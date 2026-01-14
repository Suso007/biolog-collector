module.exports = {
    apps: [{
        name: 'data-collector',
        script: './dist/index.js',
        instances: 1,
        autorestart: true,
        watch: false,
        max_memory_restart: '1G',
        env_file: '.env',
        env: {
            NODE_ENV: 'production'
        },
        error_file: './logs/pm2-error.log',
        out_file: './logs/pm2-out.log',
        log_file: './logs/pm2-combined.log',
        time: true,
        merge_logs: true,
        // Restart configuration
        min_uptime: '10s',
        max_restarts: 10,
        // Graceful shutdown
        kill_timeout: 5000,
        wait_ready: true,
        listen_timeout: 3000,
        // Auto restart on crashes
        exp_backoff_restart_delay: 100,
    }]
};
