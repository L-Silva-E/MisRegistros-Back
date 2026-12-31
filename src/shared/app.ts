import express, { NextFunction, Request, Response, Router } from "express";

// eslint-disable-next-line @typescript-eslint/no-require-imports -- falta @types/cors para usar import
const cors = require("cors");

interface AppRouter {
  router: Router;
}

class App {
  public app: express.Application;
  public port: number;

  constructor(routers: AppRouter[], port: number) {
    this.app = express();
    this.app.use(cors());
    this.port = port;
    this.initializeMiddlewares();
    this.initializeRouters(routers);
  }

  private initializeMiddlewares() {
    this.app.use(express.urlencoded({ extended: false }));
    this.app.use(express.json());
    this.app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
      if (err) {
        const apiError = {
          code: 400,
          message: "Bad request",
          data: {},
        };
        return res.status(apiError.code).json(apiError);
      }
      return next();
    });
  }

  private initializeRouters(routers: AppRouter[]) {
    routers.forEach((router) => {
      this.app.use("", router.router);
    });
  }

  public async listen() {
    this.app.listen(this.port, () => {});
  }
}

export default App;
