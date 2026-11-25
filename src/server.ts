import './services/env-config.service.js'

import express from 'express'
import compression from 'compression'
import cors from 'cors'
import helmet from 'helmet'

import os from 'node:os'
import cluster from 'node:cluster'
import type { Server } from 'node:http'

import { envs } from './services/environment.service.js'
import { appRouter } from './app.router.js'
import { handleGlobalErrors } from './handlers/_global/error-global.handler.js'
import { closeAllRedisClients } from './services/redis.service.js'

const availableCores = os.availableParallelism()

let server: Server | undefined
let isShuttingDown: boolean = false

if (cluster.isPrimary && envs.use_cluster_module === 'true') {
    console.info(`Number of cores available: ${availableCores}`)

    const spawnWorker = () => {
        const clusterWorker = cluster.fork()

        clusterWorker.on('exit', (code, signal) => {
            if (signal) {
                console.warn(`Cluster worker ${clusterWorker.process.pid} killed by signal: ${signal}`)
            } else if (code !== 0) {
                console.warn(`Cluster worker ${clusterWorker.process.pid} exited with error code: ${code}`)
            } else {
                console.info(`Cluster worker ${clusterWorker.process.pid} exited cleanly.`)
            }

            // Respawn only on unexpected crash and when primary is NOT shutting down
            if (!isShuttingDown && code !== 0 && !signal) {
                console.info('Spawning replacement worker in 1s...')
                setTimeout(spawnWorker, 1000)
            }
        })
    }

    for (let i = 0; i < availableCores; i++) {
        spawnWorker()
    }
} else {

    const app = express()

    app.use(express.json())
    app.use(express.urlencoded({ extended: true }))
    app.use(cors())
    app.use(helmet())
    app.use(compression())

    app.use(appRouter)

    app.use(handleGlobalErrors)

    server = app.listen(envs.port, () => console.log(`Server started listening at: ${envs.port}`))

}

// Unified Graceful Shutdown & Fatal Error Handlers (runs for both Primary & Workers)
const gracefulShutdown = async (exitCode = 0, reason = 'SIGTERM'): Promise<void> => {
    if (isShuttingDown) return
    isShuttingDown = true

    console.info(`[Shutdown] Initiating shutdown (${reason}) on PID ${process.pid}...`)

    const forceExitTimer = setTimeout(() => {
        console.error('[Shutdown] Forced exit after timeout')
        process.exit(exitCode || 1)
    }, 10_000)
    forceExitTimer.unref()

    try {
        // Primary process: tell all workers to shut down gracefully
        if (cluster.isPrimary && envs.use_cluster_module === 'true') {
            for (const id in cluster.workers) {
                cluster.workers[id]?.kill('SIGTERM')
            }
        }

        // Worker / single-process: close HTTP server and Redis connections
        if (server) {
            await new Promise<void>((resolve) => server!.close(() => resolve()))
        }
        await closeAllRedisClients()
    } catch (cleanupErr) {
        console.error('[Shutdown] Error during cleanup:', cleanupErr)
    } finally {
        process.exit(exitCode)
    }
}

process.on('SIGTERM', () => void gracefulShutdown(0, 'SIGTERM'))
process.on('SIGINT', () => void gracefulShutdown(0, 'SIGINT'))

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason)
    void gracefulShutdown(1, 'unhandledRejection')
})

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err)
    void gracefulShutdown(1, 'uncaughtException')
})