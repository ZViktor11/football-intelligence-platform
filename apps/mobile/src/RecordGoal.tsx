import { colors } from './theme';

import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { createMatchEvent } from './matchEvents';
import { SessionExpiredError } from './apiClient';
import { pitchState } from './pitchState';

type Player = {
  id: number;
  firstName: string;
  lastName: string;
  teamId?: number | null;
};

type Team = {
  id: number;
  name: string;
};

type SquadEntry = {
  playerId: number;
  teamId: number;
  role: 'STARTER' | 'SUBSTITUTE';
};

type MatchEvent = {
  id: number;
  type: string;
  minute: number | null;
  playerOutId: number | null;
  playerInId: number | null;
  playerId: number | null;
};

function getOnPitchPlayerIds(
  squad: SquadEntry[],
  events: MatchEvent[],
  minute: number,
): Set<number> {
  return pitchState(squad, events, minute).onPitch;
}

type RecordGoalProps = {
  matchId: number;
  currentMinute: number | null;
  homeTeam: Team;
  awayTeam: Team;
  players: Player[];
  squad: SquadEntry[];
  events: MatchEvent[];
  token: string;
  onSaved: () => Promise<void>;
  onSessionExpired: () => void;
};

export function RecordGoal({
  matchId,
  currentMinute,
  homeTeam,
  awayTeam,
  players,
  squad,
  events,
  token,
  onSaved,
  onSessionExpired,
}: RecordGoalProps) {
  const [teamId, setTeamId] = useState<number>(homeTeam.id);
  const [playerId, setPlayerId] = useState<number | null>(null);
  const [isOwnGoal, setIsOwnGoal] = useState(false);
  const [editedMinute, setEditedMinute] = useState<{ matchId: number; value: string } | null>(null);
  const minute = editedMinute?.matchId === matchId
    ? editedMinute.value
    : currentMinute !== null ? String(currentMinute) : '';
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);


  const parsedMinute = Number(minute.trim());
  const validMinute =
    minute.trim() !== '' &&
    Number.isInteger(parsedMinute) &&
    parsedMinute >= 0 &&
    parsedMinute <= 120;

  const onPitchIds = validMinute
    ? getOnPitchPlayerIds(squad, events, parsedMinute)
    : new Set<number>();

  const teamPlayers = players.filter(
    (player) =>
      player.teamId === teamId &&
      onPitchIds.has(player.id),
  );

  function selectTeam(id: number) {
    setTeamId(id);
    setPlayerId(null);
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

    if (playerId !== null && !teamPlayers.some((player) => player.id === playerId)) {
      setError('Selected goalscorer is not on the pitch at this minute.');
      setSuccess(null);
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      await createMatchEvent(token, {
        type: 'GOAL',
        matchId,
        teamId,
        minute: parsedMinute,
        isOwnGoal,
        ...(playerId !== null ? { playerId } : {}),
      });

      setPlayerId(null);
      setEditedMinute(null);
      setIsOwnGoal(false);
      await onSaved();
      setSuccess(isOwnGoal ? 'Own goal recorded successfully.' : 'Goal recorded successfully.');
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        onSessionExpired();
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : 'Could not record goal.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Record goal</Text>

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

      <Text style={styles.hint}>
        Current match minute is suggested automatically.
        You can change it for an earlier event.
      </Text>

      <Text style={styles.label}>{isOwnGoal ? 'Team committing the own goal' : 'Scoring team'}</Text>

      <View style={styles.row}>
        {[homeTeam, awayTeam].map((team) => (
          <Pressable
            key={team.id}
            onPress={() => selectTeam(team.id)}
            disabled={saving}
            style={[
              styles.option,
              teamId === team.id && styles.selected,
            ]}
          >
            <Text style={styles.optionText}>{team.name}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        onPress={() => { setIsOwnGoal(value => !value); setError(null); setSuccess(null); }}
        disabled={saving}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isOwnGoal }}
        style={[styles.option, isOwnGoal && styles.selected]}
      >
        <Text style={styles.optionText}>{isOwnGoal ? '☑ Own goal' : '☐ Own goal'}</Text>
      </Pressable>
      {isOwnGoal && <Text style={styles.hint}>Select the team whose player scored the own goal. The point is awarded to the opposing team.</Text>}

      <Text style={styles.label}>{isOwnGoal ? 'Player committing the own goal (optional)' : 'Goalscorer (optional)'}</Text>

      <Pressable
        onPress={() => setPlayerId(null)}
        disabled={saving}
        style={[
          styles.option,
          playerId === null && styles.selected,
        ]}
      >
        <Text style={styles.optionText}>
          Unknown / no player
        </Text>
      </Pressable>

      {teamPlayers.map((player) => (
        <Pressable
          key={player.id}
          onPress={() => setPlayerId(player.id)}
          disabled={saving}
          style={[
            styles.option,
            playerId === player.id && styles.selected,
          ]}
        >
          <Text style={styles.optionText}>
            {player.firstName} {player.lastName}
          </Text>
        </Pressable>
      ))}

      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : null}

      {success ? (
        <Text style={styles.success}>{success}</Text>
      ) : null}

      <Pressable
        onPress={() => void handleSave()}
        disabled={saving}
        style={[
          styles.saveButton,
          saving && styles.disabled,
        ]}
      >
        {saving ? (
          <ActivityIndicator color={colors.background} />
        ) : (
          <Text style={styles.saveText}>Record goal</Text>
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
  hint: {
    color: colors.muted,
    fontSize: 12,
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
    opacity: 0.6,
  },
  error: {
    color: colors.error,
  },
  success: {
    color: colors.accentSoft,
  },
});
