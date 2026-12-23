import { COUNTRIES, LANGUAGES, type Country, type LanguageCode } from '@akinza/shared';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/ui/chip';
import { StepScreen } from '@/components/ui/step-screen';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useEditMode } from '@/hooks/use-edit-mode';
import { saveOrigin } from '@/lib/onboarding';
import { getMyProfile } from '@/lib/profile';
import { useSubmit } from '@/lib/use-submit';
import { useUserId } from '@/providers/session';

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const SORTED_COUNTRIES = [...COUNTRIES].sort((a, b) => a.label.localeCompare(b.label, 'fr'));

export default function OriginStep() {
  const userId = useUserId();
  const [query, setQuery] = useState('');
  const [countries, setCountries] = useState<Country[]>([]);
  const [languages, setLanguages] = useState<LanguageCode[]>(['fr']);
  const { loading, error, setError, run } = useSubmit();
  const editing = useEditMode();

  useEffect(() => {
    if (!editing) return;
    getMyProfile().then((p) => {
      if (!p) return;
      const codes = [p.originCountry, p.secondOriginCountry].filter((c): c is string => !!c);
      setCountries(codes.map((code) => COUNTRIES.find((c) => c.code === code)).filter((c): c is Country => !!c));
      if (p.languages.length > 0) setLanguages(p.languages);
    }, (e: Error) => setError(e.message));
  }, [editing, setError]);

  const results = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return [];
    return SORTED_COUNTRIES.filter((c) => normalize(c.label).includes(q) && !countries.includes(c)).slice(0, 8);
  }, [query, countries]);

  const addCountry = (c: Country) => {
    if (countries.length < 2) setCountries([...countries, c]);
    setQuery('');
  };

  const toggleLanguage = (code: LanguageCode) =>
    setLanguages(languages.includes(code) ? languages.filter((l) => l !== code) : [...languages, code]);

  const submit = () =>
    run(async () => {
      await saveOrigin(userId!, {
        originCountry: countries[0]!.code,
        secondOriginCountry: countries[1]?.code ?? null,
        languages,
      });
      if (editing) router.back();
      else router.push('/inscription/religion');
    });

  return (
    <StepScreen
      step={editing ? undefined : 'Étape 3 sur 6'}
      title="D'où venez-vous ?"
      subtitle="Votre pays d'origine, ou celui de votre famille. Vous pouvez en indiquer deux."
      primaryLabel={editing ? 'Enregistrer' : 'Continuer'}
      onPrimary={submit}
      primaryDisabled={countries.length === 0 || languages.length === 0}
      loading={loading}
      error={error}
    >
      {countries.length > 0 && (
        <View style={styles.chips}>
          {countries.map((c) => (
            <Chip
              key={c.code}
              label={`${c.label}  ✕`}
              selected
              onPress={() => setCountries(countries.filter((x) => x !== c))}
            />
          ))}
        </View>
      )}

      {countries.length < 2 && (
        <View style={styles.group}>
          <TextField
            label={countries.length === 0 ? "Pays d'origine" : 'Un deuxième pays (facultatif)'}
            value={query}
            onChangeText={setQuery}
            placeholder="Ex. Liban, Colombie, Sénégal…"
          />
          <View style={styles.chips}>
            {results.map((c) => (
              <Chip key={c.code} label={c.label} selected={false} onPress={() => addCountry(c)} />
            ))}
          </View>
          {query.trim().length > 1 && results.length === 0 && (
            <ThemedText type="small" themeColor="textSecondary">
              Pays introuvable pour l'instant. Écrivez-nous, nous l'ajouterons.
            </ThemedText>
          )}
        </View>
      )}

      <View style={styles.group}>
        <ThemedText type="smallBold">Langues parlées</ThemedText>
        <View style={styles.chips}>
          {(Object.keys(LANGUAGES) as LanguageCode[]).map((code) => (
            <Chip
              key={code}
              label={LANGUAGES[code]}
              selected={languages.includes(code)}
              onPress={() => toggleLanguage(code)}
            />
          ))}
        </View>
      </View>
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
