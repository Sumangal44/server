import type { User } from './lib/db';

export interface AppEnv {
  Variables: {
    user?: User;
  };
}
