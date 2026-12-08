import { colors } from './theme';

import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { API_URL } from './config';
import { createMatchEvent } from './matchEvents';
import { SessionExpiredError } from './apiClient';
import { pitchState } from './pitchState';

type Team = {
  id: number;
  name: string;
};

type Player = {
  id: number;
  firstName: string;
  lastName: string;
};

type SquadEntry = {
  id: number;
  teamId: number;
  playerId: number;
  role: 'STARTER' | 'SUBSTITUTE';
  player: Player;
};

type SubstitutionEvent = {
  id: number;
  type: string;
  teamId?: number | null;
  playerOutId?: number | null;
  playerInId?: number | null;
  playerId?: number | null;
  minute?: number | null;
};

type Props = {
  matchId: number;
  currentMinute: number | null;
  homeTeam: Team;
  awayTeam: Team;
  events: SubstitutionEvent[];
  token: string;
  onSaved: () => Promise<void>;
  onSessionExpired: () => void;
};

export function RecordSubstitution({
  matchId,
  currentMinute,
  homeTeam,
  awayTeam,
  events,
  token,
  onSaved,
  onSessionExpired,
}: Props) {
  const [squad, setSquad] = useState<SquadEntry[]>([]);
  const [teamId, setTeamId] = useState(homeTeam.id);
  const [playerOutId, setPlayerOutId] = useState<number | null>(null);
  const [playerInId, setPlayerInId] = useState<number | null>(null);
  const [editedMinute, setEditedMinute] = useState<{ matchId: number; value: string } | null>(null);
  const minute = editedMinute?.matchId === matchId
    ? editedMinute.value
    : currentMinute !== null ? String(currentMinute) : '';
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);


  useEffect(() => {
    let active = true;

    async function loadSquad() {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(
          `${API_URL}/match-squads/match/${matchId}`,
        );

        if (!response.ok) {
          throw new Error('Could not load match squad.');
        }

        const data: SquadEntry[] = await response.json();

        if (active) {
          setSquad(data);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not load match squad.',
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadSquad();

    return () => {
      active = false;
    };
  }, [matchId]);

  const { onPitch, available } = useMemo(() => {
    const teamSquad = squad.filter(
      (entry) => entry.teamId === teamId,
    );

    const { onPitch: onPitchIds, sentOff } = pitchState(teamSquad,
      events.filter(event => event.teamId === teamId), Number(minute));

    return {
      onPitch: teamSquad.filter((entry) =>
        onPitchIds.has(entry.playerId),
      ),
      available: teamSquad.filter(
        (entry) => !onPitchIds.has(entry.playerId) && !sentOff.has(entry.playerId),
      ),
    };
  }, [squad, events, teamId, minute]);

  function selectTeam(id: number) {
    setTeamId(id);
    setPlayerOutId(null);
    setPlayerInId(null);
    setError(null);
    setSuccess(null);
  }

  function handleMinuteChange(value: string) {
    setEditedMinute({ matchId, value });
    setError(null);
    setSuccess(null);
  }

  async function handleSave() {
    if (saving) return;

    if (playerOutId === null || playerInId === null ||
      !onPitch.some(p => p.playerId === playerOutId) || !available.some(p => p.playerId === playerInId)) {
      setError('Select both players.');
      return;
    }

    const trimmedMinute = minute.trim();
    const parsedMinute = Number(trimmedMinute);

    if (
      trimmedMinute === '' ||
      !Number.isInteger(parsedMinute) ||
      parsedMinute < 0 ||
      parsedMinute > 120
    ) {
      setError('Enter a valid minute between 0 and 120.');
      setSuccess(null);
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await createMatchEvent(token, {
        type: 'SUBSTITUTION',
        matchId,
        teamId,
        playerOutId,
        playerInId,
        minute: parsedMinute,
      });

      setPlayerOutId(null);
      setPlayerInId(null);
      setEditedMinute(null);

      await onSaved();
      setSuccess('Substitution recorded successfully.');
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        onSessionExpired();
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : 'Could not record substitution.',
      );
    } finally {
      setSaving(false);
    }
  }

  function renderPlayers(
    entries: SquadEntry[],
    selectedId: number | null,
    onSelect: (id: number) => void,
  ) {
    if (entries.length === 0) {
      return (
        <Text style={styles.helper}>
          No eligible players available.
        </Text>
      );
    }

    return entries.map((entry) => (
      <Pressable
        key={entry.id}
        disabled={saving}
        onPress={() => {
          onSelect(entry.playerId);
          setError(null);
          setSuccess(null);
        }}
        style={[
          styles.option,
          selectedId === entry.playerId && styles.selected,
        ]}
      >
        <Text style={styles.optionText}>
          {entry.player.firstName} {entry.player.lastName}
        </Text>
      </Pressable>
    ));
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Record substitution</Text>

      <Text style={styles.label}>Match minute</Text>

      <TextInput
        style={styles.minuteInput}
        value={minute}
        onChangeText={handleMinuteChange}
        keyboardType="number-pad"
        placeholder="Enter minute (0-120)"
        placeholderTextColor={colors.muted}
        maxLength={3}
        editable={!saving}
        selectTextOnFocus
      />

      <Text style={styles.helper}>
        Current match minute is suggested automatically.
        You can change it for an earlier event.
      </Text>

      <Text style={styles.label}>Team</Text>
      <View style={styles.row}>
        {[homeTeam, awayTeam].map((team) => (
          <Pressable
            key={team.id}
            disabled={saving}
            onPress={() => selectTeam(team.id)}
            style={[
              styles.option,
              teamId === team.id && styles.selected,
            ]}
          >
            <Text style={styles.optionText}>{team.name}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator />
      ) : (
        <>
          <Text style={styles.label}>Player leaving</Text>
          <View style={styles.row}>
            {renderPlayers(
              onPitch,
              playerOutId,
              setPlayerOutId,
            )}
          </View>

          <Text style={styles.label}>Player entering</Text>
          <View style={styles.row}>
            {renderPlayers(
              available,
              playerInId,
              setPlayerInId,
            )}
          </View>
        </>
      )}

      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : null}

      {success ? (
        <Text style={styles.success}>{success}</Text>
      ) : null}

      <Pressable
        disabled={
          loading ||
          saving ||
          playerOutId === null ||
          playerInId === null
        }
        onPress={() => void handleSave()}
        style={[
          styles.saveButton,
          (loading ||
            saving ||
            playerOutId === null ||
            playerInId === null) &&
            styles.disabled,
        ]}
      >
        {saving ? (
          <ActivityIndicator color={colors.background} />
        ) : (
          <Text style={styles.saveText}>
            Record substitution
          </Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    gap: 10,
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  label: {
    color: colors.mutedLight,
    fontWeight: '600',
    marginTop: 8,
  },
  minuteInput: {
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  option: {
    backgroundColor: colors.cardMuted,
    borderRadius: 8,
    padding: 12,
  },
  selected: {
    backgroundColor: colors.greenDeep,
    borderColor: colors.accent,
    borderWidth: 1,
  },
  optionText: {
    color: colors.text,
    fontWeight: '600',
  },
  helper: {
    color: colors.muted,
    fontSize: 12,
  },
  saveButton: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  saveText: {
    color: colors.background,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.5,
  },
  error: {
    color: colors.error,
  },
  success: {
    color: colors.accentSoft,
  },
});
