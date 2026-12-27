import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  appType: 'mpa',
  build: {
    rolldownOptions: {
      input: {
        home: resolve('index.html'),
        login: resolve('login.html'),
        register: resolve('register.html'),
        signup: resolve('signup.html'),
        app: resolve('app.html'),
      },
    },
  },
});
