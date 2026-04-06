module.exports = {
  apps: [
    {
      name: 'plantsale-dev',
      script: 'npx',
      args: 'vite --port 5177',
      cwd: __dirname,
      watch: false,
      autorestart: true,
      env: {
        NODE_ENV: 'development',
      },
    },
  ],
};
