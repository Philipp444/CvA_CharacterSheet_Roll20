// Schreibt die Bilder des Bogens nach build/images/ (siehe scripts/bilder.mjs). Laeuft als postbuild und prewatch.
import { bilderSchreiben } from './bilder.mjs';

bilderSchreiben();
