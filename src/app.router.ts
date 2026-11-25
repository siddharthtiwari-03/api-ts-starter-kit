import { Router } from "express";
import { userRouter } from "./routers/user.router.js";
import { globalRouter } from "./routers/_global.router.js";
import { handle404Error } from "./handlers/_global/error-404.handler.js";

export const appRouter: Router = Router({ mergeParams: true })


appRouter.use('/users', userRouter.privateRoutes, userRouter.protectedRoutes)

appRouter.use(globalRouter)

appRouter.use(handle404Error)