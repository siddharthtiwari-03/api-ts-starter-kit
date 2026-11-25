import type { NextFunction, Request, Response } from "express";

export const handleGlobalErrors = (err: Error | any, req: Request, res: Response, next: NextFunction) => {
    console.log('Global Error Handler invoke!')
    if (err) {
        if (res.headersSent) {
            return next(err);
        }

        const code = err.status || err.statusCode || 500

        return res.status(code).json({ success: false, error: err.message })
    }

    return next()
}