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
import { pitchState, type PitchEvent } from './pitchState';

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

type CardType = 'YELLOW_CARD' | 'RED_CARD';

type RecordCardProps = {
  matchId: number;
  currentMinute: number | null;
  homeTeam: Team;
  awayTeam: Team;
  players: Player[];
  squad: { playerId: number; role: string }[];
  events: PitchEvent[];
  token: string;
  onSaved: () => Promise<void>;
  onSessionExpired: () => void;
};

export function RecordCard({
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
}: RecordCardProps) {
  const [teamId, setTeamId] = useState(homeTeam.id);
  const [playerId, setPlayerId] = useState<number | null>(null);
  const [cardType, setCardType] = useState<CardType>('YELLOW_CARD');
  const [editedMinute, setEditedMinute] = useState<{ matchId: number; value: string } | null>(null);
  const minute = editedMinute?.matchId === matchId
    ? editedMinute.value
    : currentMinute !== null ? String(currentMinute) : '';
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);


  const { sentOff } = pitchState(squad, events, Number(minute));
  const teamPlayers = players.filter(
    (player) => player.teamId === teamId && squad.some(p => p.playerId === player.id) && !sentOff.has(player.id),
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

    if (playerId === null || !teamPlayers.some(p => p.id === playerId)) {
      setError('Please select a player.');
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
        type: cardType,
        matchId,
        teamId,
        playerId,
        minute: parsedMinute,
      });

      setPlayerId(null);
      setEditedMinute(null);
      await onSaved();
      setSuccess('Card recorded successfully.');
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        onSessionExpired();
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : 'Could not record card.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Record card</Text>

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

      <Text style={styles.label}>Card type</Text>

      <View style={styles.row}>
        <Pressable
          onPress={() => {
            setCardType('YELLOW_CARD');
            setError(null);
            setSuccess(null);
          }}
          disabled={saving}
          style={[
            styles.option,
            cardType === 'YELLOW_CARD' && styles.selected,
          ]}
        >
          <Text style={styles.optionText}>Yellow card</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setCardType('RED_CARD');
            setError(null);
            setSuccess(null);
          }}
          disabled={saving}
          style={[
            styles.option,
            cardType === 'RED_CARD' && styles.selected,
          ]}
        >
          <Text style={styles.optionText}>Red card</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>Team</Text>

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

      <Text style={styles.label}>Player</Text>

      {teamPlayers.length === 0 ? (
        <Text style={styles.helper}>
          No players found for this team.
        </Text>
      ) : (
        teamPlayers.map((player) => (
          <Pressable
            key={player.id}
            onPress={() => {
              setPlayerId(player.id);
              setError(null);
              setSuccess(null);
            }}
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
        ))
      )}

      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : null}

      {success ? (
        <Text style={styles.success}>{success}</Text>
      ) : null}

      <Pressable
        onPress={() => void handleSave()}
        disabled={saving || playerId === null}
        style={[
          styles.saveButton,
          (saving || playerId === null) && styles.disabled,
        ]}
      >
        {saving ? (
          <ActivityIndicator color={colors.background} />
        ) : (
          <Text style={styles.saveText}>Record card</Text>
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
