import { TABLE_SIZE } from '@akinza/shared';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/table/avatar';
import { VerifiedBadge } from '@/components/ui/verified-badge';
import { Typo, type PaletteCouleurs } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { useStyles } from '@/hooks/use-styles';
import type { Companion } from '@/lib/outings';

/** Largeur d'une place : l'avatar centré et son libellé dessous. */
const SEAT_BOX = 96;

type Props = {
  companions: Companion[];
  /** Initiale du membre, affichée à sa place en haut de la table. */
  myInitial: string;
  size?: number;
};

/**
 * La table ronde « 5 + vous » : le membre en haut, les autres convives autour.
 * Avant la révélation, chaque place montre une silhouette et un indice (tranche d'âge).
 */
export function RoundTable({ companions, myInitial, size = 280 }: Props) {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const center = size / 2;
  const radius = size * 0.36;
  const seat = 50;
  const others = Array.from({ length: TABLE_SIZE - 1 }, (_, i) => companions[i] ?? null);

  const place = (index: number) => {
    const angle = ((-90 + index * (360 / TABLE_SIZE)) * Math.PI) / 180;
    return { left: center + radius * Math.cos(angle) - SEAT_BOX / 2, top: center + radius * Math.sin(angle) - seat / 2 };
  };

  return (
    <View style={{ width: size, height: size + 16 }} accessible accessibilityLabel={describe(companions)}>
      <View
        style={[
          styles.plate,
          { width: size * 0.44, height: size * 0.44, borderRadius: size, left: center - size * 0.22, top: center - size * 0.22 },
        ]}
      >
        <Text style={styles.plateTitle}>5 + vous</Text>
        <Text style={styles.plateSub}>table pour six</Text>
      </View>

      <View style={[styles.seat, place(0)]}>
        <Avatar size={seat} initial={myInitial} background={P.bordeaux} ring={P.blanc} />
        <Text style={[styles.label, styles.me]}>Vous</Text>
      </View>

      {others.map((c, i) => (
        <View key={c ? `c${c.seat}` : `vide${i}`} style={[styles.seat, place(i + 1)]}>
          {c ? (
            <View>
              <Avatar
                size={seat}
                initial={c.revealed && c.firstName ? c.firstName.charAt(0) : null}
                background={c.revealed ? P.encre : P.brume}
                ring={P.blanc}
              />
              {c.verified && (
                <View style={styles.badge}>
                  <VerifiedBadge size={18} />
                </View>
              )}
            </View>
          ) : (
            <View style={[styles.empty, { width: seat, height: seat, borderRadius: seat / 2 }]} />
          )}
          <Text style={styles.label} numberOfLines={1}>
            {c ? (c.revealed && c.firstName ? c.firstName : `${c.ageFrom}-${c.ageFrom + 4} ans`) : 'Place libre'}
          </Text>
        </View>
      ))}
    </View>
  );
}

function describe(companions: Companion[]): string {
  const n = companions.length;
  if (n === 0) return 'Votre table est en cours de constitution.';
  const verified = companions.filter((c) => c.verified).length;
  return `Table de ${n + 1} personnes : vous et ${n} autre${n > 1 ? 's' : ''} convive${n > 1 ? 's' : ''}${
    verified > 0 ? `, dont ${verified} au profil vérifié` : ''
  }.`;
}

const makeStyles = (P: PaletteCouleurs) =>
  StyleSheet.create({
    plate: {
      position: 'absolute',
      backgroundColor: P.blanc,
      borderWidth: 10,
      borderColor: P.citronPale,
      alignItems: 'center',
      justifyContent: 'center',
    },
    plateTitle: { fontFamily: Typo.display, fontSize: 20, color: P.encre },
    plateSub: { fontFamily: Typo.medium, fontSize: 11, color: P.muted },
    seat: { position: 'absolute', width: SEAT_BOX, alignItems: 'center' },
    badge: { position: 'absolute', right: -4, bottom: -2 },
    label: { marginTop: 4, width: SEAT_BOX, textAlign: 'center', fontFamily: Typo.semibold, fontSize: 11, color: P.muted },
    me: { color: P.bordeaux, fontFamily: Typo.bold },
    empty: { borderWidth: 2, borderStyle: 'dashed', borderColor: P.brume },
  });
