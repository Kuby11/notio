import { ArrowUpRight, Clock, Eye, Files, UserRound } from 'lucide-react';

export const LIBRARY_COLUMNS = [
  { id: 'name', icon: Files, width: '38%' },
  { id: 'createdBy', icon: UserRound, width: '16%' },
  { id: 'source', icon: ArrowUpRight, width: '20%' },
  { id: 'lastEdited', icon: Clock, width: '13%' },
  { id: 'lastVisited', icon: Eye, width: '13%' },
] as const;

export type LibraryColumn = (typeof LIBRARY_COLUMNS)[number]['id'];
export type HideableLibraryColumn = Exclude<LibraryColumn, 'name'>;
