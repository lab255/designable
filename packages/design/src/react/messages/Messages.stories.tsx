'use client';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import type { StoryObj } from '@storybook/react-vite';
import {
  BarChart,
  CommandPalette,
  DataGrid,
  I18nProvider,
  Inline,
  MessagesProvider,
  OfflineNotice,
  Stack,
  StatCard,
  Text,
  type Messages,
} from '../index';

export default { title: 'Components/Messages', component: MessagesProvider };

const french = {
  commandPalette: {
    title: 'Recherche',
    input: 'Rechercher une agence',
    placeholder: 'Nom de l’agence',
    clearSearch: 'Effacer',
    search: 'Rechercher',
    empty: 'Aucune agence trouvée.',
    results: 'Résultats',
    commands: 'Agences',
    close: 'Fermer',
    resultCount: (n, locale) =>
      n.toLocaleString(locale) + (new Intl.PluralRules(locale).select(n) === 'one' ? ' agence' : ' agences'),
  },
  charts: {
    category: 'Jour',
    showTable: 'Voir le tableau',
    hideTable: 'Masquer le tableau',
    plot: (title) => 'Graphique de ' + title,
    data: (title) => 'Données de ' + title,
  },
  statCard: { up: 'Hausse', down: 'Baisse', steady: 'Stable' },
  pageState: { offline: 'Hors connexion', updated: (age) => 'Mis à jour ' + age },
  dataGrid: {
    display: 'Affichage',
    compact: 'Lignes compactes',
    comparison: (label) => 'Comparaison des ' + label,
    resize: 'Redimensionner',
    width: (name) => name + ' (px)',
    showColumn: (name) => 'Afficher ' + name,
    resetWidths: 'Réinitialiser les largeurs',
    selected: (n, locale) => n.toLocaleString(locale) + ' en sélection',
    sortFilter: 'Trier et filtrer',
    customOrder: 'Ordre initial',
    options: (name) => 'Options de ' + name,
    filter: (name) => 'Filtrer par ' + name,
    contains: 'Contient…',
    clearSearch: 'Effacer',
    filtered: (label) => label + ', filtre actif',
    ascending: 'Croissant',
    descending: 'Décroissant',
    sort: (label, dir) => 'Trier ' + label + ' par ordre ' + (dir === 'ascending' ? 'croissant' : 'décroissant'),
    noResults: 'Aucun résultat',
    clearColumns: 'Effacer les filtres',
    noMatches: (query) => 'Aucun résultat pour ' + query,
    done: 'Terminé',
  },
} satisfies Messages;

const sites = [
  { id: 'lyon', label: 'Lyon', group: 'Rhône', value: 127 },
  { id: 'vienne', label: 'Vienne', group: 'Isère', value: 84 },
];
function Dispatch() {
  const [site, choose] = useState(sites[0]!);
  return (
    <I18nProvider locale="fr-FR">
      <MessagesProvider messages={french}>
        <Stack lang="fr" gap="md" style={{ inlineSize: 'min(36rem,100%)' }}>
          <Inline justify="between">
            <Text role="title2">Expéditions</Text>
            <CommandPalette
              commands={sites}
              strings={{ search: 'Choisir une agence' }}
              onSelect={(c) => choose(sites.find((s) => s.id === c.id)!)}
            />
          </Inline>
          <StatCard
            label={site.label}
            value={site.value}
            unit="colis"
            delta={{ direction: 'up', label: 'de 8 % cette semaine' }}
          />
          <BarChart
            title="Colis par jour"
            labels={['Lun', 'Mar', 'Mer', 'Jeu']}
            series={[{ name: site.label, values: [23, 35, 19, site.value - 77] }]}
          />
          <DataGrid
            label="agences"
            selectable={false}
            rows={sites}
            columns={[
              { id: 'site', label: 'Agence', value: (s) => s.label },
              { id: 'parcels', label: 'Colis', numeric: true, sortable: true, value: (s) => s.value },
            ]}
          />
          <OfflineNotice age="il y a 4 minutes" />
        </Stack>
      </MessagesProvider>
    </I18nProvider>
  );
}
export const French: StoryObj = {
  render: () => <Dispatch />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const button = c.getByRole('button', { name: 'Choisir une agence' });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const dialog = within(await within(document.body).findByRole('dialog', { name: 'Recherche' }));
    await waitFor(() => expect(dialog.getByRole('searchbox', { name: 'Rechercher une agence' })).toHaveFocus());
    await dialog.findByText('2 agences');
    await userEvent.keyboard('Vienne');
    await dialog.findByText('1 agence');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(button).toHaveFocus());
    await expect(c.getByRole('button', { name: 'Voir le tableau' })).toBeVisible();
  },
};
