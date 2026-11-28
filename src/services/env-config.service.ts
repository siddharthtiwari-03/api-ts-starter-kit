import dotenv from 'dotenv'

dotenv.config({ quiet: true, fast: true })


// Override with environment-specific file if APP_ENV is set
const envFiles = {
    dev: '.env.dev',
    prod: '.env.prod',
    stage: '.env.stage',
}

const app_env = (process.env.APP_ENV as keyof typeof envFiles) || 'dev'

const targetEnvFile = envFiles[app_env]

if (targetEnvFile) {
    dotenv.config({ path: [targetEnvFile], quiet: true, override: true, fast: true })
}