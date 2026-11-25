import type { NextFunction, Request, Response } from "express";

export const handle404Error = (req: Request, res: Response, next: NextFunction) => {
    console.log('route not found', req.path)
    return res.status(404).json({ message: 'URL not found!' })
}