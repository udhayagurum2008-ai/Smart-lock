export type AndroidFileCategory =
  | 'Build & Manifest'
  | 'Security & Data'
  | 'Locking Service'
  | 'UI & Compose';

export interface AndroidSourceFile {
  path: string;
  category: AndroidFileCategory;
  language: 'kotlin' | 'xml' | 'gradle' | 'toml' | 'properties';
  summary: string;
  content: string;
}
