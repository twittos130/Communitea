/**
 * Arbre des religions, du plus large au plus précis.
 *
 * Source de vérité unique : la table `religions` de Supabase est générée
 * à partir de ce fichier (`pnpm seed:generate`). Pour ajouter une branche,
 * modifiez ce fichier puis régénérez le seed.
 *
 * Les intitulés sont sensibles : chaque ajout doit être relu par des membres
 * de la communauté concernée.
 */
export type ReligionNode = {
  /** Identifiant stable, en kebab-case, jamais modifié une fois en production. */
  id: string;
  label: string;
  children?: ReligionNode[];
};

export const RELIGION_TREE: ReligionNode[] = [
  {
    id: 'christianisme',
    label: 'Chrétien',
    children: [
      {
        id: 'catholique',
        label: 'Catholique',
        children: [
          { id: 'catholique-latin', label: 'Latin' },
          { id: 'catholique-maronite', label: 'Maronite' },
          { id: 'catholique-melkite', label: 'Melkite' },
          { id: 'catholique-chaldeen', label: 'Chaldéen' },
          { id: 'catholique-copte', label: 'Copte catholique' },
          { id: 'catholique-syriaque', label: 'Syriaque catholique' },
          { id: 'catholique-armenien', label: 'Arménien catholique' },
        ],
      },
      {
        id: 'orthodoxe',
        label: 'Orthodoxe',
        children: [
          {
            id: 'orthodoxe-oriental',
            label: 'Orthodoxe oriental',
            children: [
              { id: 'orthodoxe-copte', label: 'Copte orthodoxe' },
              { id: 'orthodoxe-ethiopien-erythreen', label: 'Éthiopien / Érythréen' },
              { id: 'orthodoxe-syriaque', label: 'Syriaque orthodoxe' },
              { id: 'orthodoxe-armenien-apostolique', label: 'Arménien apostolique' },
            ],
          },
          {
            id: 'orthodoxe-byzantin',
            label: 'Orthodoxe byzantin',
            children: [
              { id: 'orthodoxe-grec', label: 'Grec' },
              { id: 'orthodoxe-russe', label: 'Russe' },
              { id: 'orthodoxe-serbe', label: 'Serbe' },
              { id: 'orthodoxe-roumain', label: 'Roumain' },
              { id: 'orthodoxe-antiochien', label: 'Antiochien' },
            ],
          },
        ],
      },
      {
        id: 'protestant',
        label: 'Protestant / Évangélique',
        children: [
          { id: 'protestant-evangelique', label: 'Évangélique' },
          { id: 'protestant-pentecotiste', label: 'Pentecôtiste' },
          { id: 'protestant-baptiste', label: 'Baptiste' },
          { id: 'protestant-reforme-lutherien', label: 'Réformé / Luthérien' },
          { id: 'protestant-adventiste', label: 'Adventiste' },
        ],
      },
    ],
  },
  {
    id: 'islam',
    label: 'Musulman',
    children: [
      {
        id: 'sunnite',
        label: 'Sunnite',
        children: [
          { id: 'sunnite-malikite', label: 'Malikite' },
          { id: 'sunnite-hanafite', label: 'Hanafite' },
          { id: 'sunnite-chafeite', label: 'Chaféite' },
          { id: 'sunnite-hanbalite', label: 'Hanbalite' },
        ],
      },
      {
        id: 'chiite',
        label: 'Chiite',
        children: [
          { id: 'chiite-duodecimain', label: 'Duodécimain' },
          { id: 'chiite-ismaelien', label: 'Ismaélien' },
        ],
      },
      { id: 'ibadite', label: 'Ibadite' },
    ],
  },
  {
    id: 'judaisme',
    label: 'Juif',
    children: [
      { id: 'judaisme-ashkenaze', label: 'Ashkénaze' },
      { id: 'judaisme-sefarade', label: 'Séfarade' },
      { id: 'judaisme-mizrahi', label: 'Mizrahi' },
    ],
  },
  {
    id: 'autres-religions',
    label: 'Autre religion',
    children: [
      { id: 'bouddhisme', label: 'Bouddhiste' },
      { id: 'hindouisme', label: 'Hindou' },
      { id: 'sikhisme', label: 'Sikh' },
      { id: 'druze', label: 'Druze' },
      { id: 'alaouite', label: 'Alaouite' },
      { id: 'yezidi', label: 'Yézidi' },
    ],
  },
  { id: 'sans-religion', label: 'Sans religion / spirituel' },
];

export type FlatReligion = {
  id: string;
  label: string;
  parentId: string | null;
  /** 1 = racine (ex. Chrétien), 2 = branche (ex. Orthodoxe), etc. */
  level: number;
  /** Identifiant de la racine : c'est ce niveau que le matching respecte strictement. */
  rootId: string;
};

/** Aplatit l'arbre en liste (pour la base de données et les recherches). */
export function flattenReligions(tree: ReligionNode[] = RELIGION_TREE): FlatReligion[] {
  const out: FlatReligion[] = [];
  const walk = (nodes: ReligionNode[], parentId: string | null, level: number, rootId: string | null) => {
    for (const node of nodes) {
      const root = rootId ?? node.id;
      out.push({ id: node.id, label: node.label, parentId, level, rootId: root });
      if (node.children) walk(node.children, node.id, level + 1, root);
    }
  };
  walk(tree, null, 1, null);
  return out;
}

const FLAT = flattenReligions();
const BY_ID = new Map(FLAT.map((r) => [r.id, r]));

export function getReligion(id: string): FlatReligion | undefined {
  return BY_ID.get(id);
}

/** Chemin de la racine jusqu'au nœud, ex. Chrétien > Orthodoxe > Orthodoxe oriental > Copte orthodoxe. */
export function religionPath(id: string): FlatReligion[] {
  const path: FlatReligion[] = [];
  let current = BY_ID.get(id);
  while (current) {
    path.unshift(current);
    current = current.parentId ? BY_ID.get(current.parentId) : undefined;
  }
  return path;
}

/** Enfants directs d'un nœud (ou les racines si `parentId` est null). */
export function religionChildren(parentId: string | null): FlatReligion[] {
  return FLAT.filter((r) => r.parentId === parentId);
}
