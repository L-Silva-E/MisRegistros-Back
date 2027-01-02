import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../../middleware/auth.middleware";
import { HttpStatusCode } from "../../../shared/types.environment";
import StepService from "../services/step.service";
import LoggerService from "../../../services/logger";
import ErrorCodes from "../../../shared/prisma/middlewares/error.codes";
import {
  CollectionResponse,
  ItemResponse,
  DeleteResponse,
  ErrorWithCode,
} from "../../../shared/interfaces/api.response";

const stepService = new StepService();
const logger = new LoggerService("Step");

const domainErrors: Record<string, ErrorWithCode> = {
  STEP_NOT_FOUND: {
    code: HttpStatusCode.NOT_FOUND,
    response: { error: "Not Found", details: "Step not found" },
  },
  RECIPE_NOT_FOUND: {
    code: HttpStatusCode.NOT_FOUND,
    response: { error: "Not Found", details: "Recipe not found" },
  },
  RECIPE_FORBIDDEN: {
    code: HttpStatusCode.FORBIDDEN,
    response: {
      error: "Forbidden",
      details: "You can only modify the steps of your own recipes",
    },
  },
};

const getDomainError = (error: unknown): ErrorWithCode | undefined =>
  error instanceof Error ? domainErrors[error.message] : undefined;

const getOwnerFilter = (req: AuthenticatedRequest): number | undefined =>
  req.user?.role !== "ADMIN" ? req.user!.id : undefined;

export default class StepController {
  public async create(
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<Response> {
    try {
      const { body } = req;

      const step = await stepService.create(
        body,
        undefined,
        getOwnerFilter(req),
      );
      logger.info("Created", { id: step.id });

      const response: ItemResponse<typeof step> = {
        data: step,
      };

      return res.status(201).send(response);
    } catch (error: unknown) {
      const domainError = getDomainError(error);
      if (domainError) {
        return res.status(domainError.code).send(domainError.response);
      }

      logger.error("Error while creating:", {
        body: req.body,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });

      const errorBody = ErrorCodes(
        error instanceof Error ? error : new Error(String(error))
      );
      return res.status(errorBody.code).send(errorBody.response);
    }
  }

  public async get(req: Request, res: Response): Promise<Response> {
    try {
      const { query } = req;

      const dataSteps = await stepService.get(query);
      logger.info("Retrieved", { count: dataSteps.count });

      const response: CollectionResponse<(typeof dataSteps.steps)[0]> = {
        count: dataSteps.count,
        data: dataSteps.steps,
      };

      return res.status(200).send(response);
    } catch (error: unknown) {
      logger.error("Error while fetching", {
        filter: req.query,
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        name: error instanceof Error ? error.name : "UnknownError",
      });

      const errorBody = ErrorCodes(
        error instanceof Error ? error : new Error(String(error))
      );
      return res.status(errorBody.code).send(errorBody.response);
    }
  }

  public async patch(
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<Response> {
    try {
      const { body, params } = req;
      const id = Number(params.id);

      const step = await stepService.patch(
        id,
        body,
        undefined,
        getOwnerFilter(req),
      );
      logger.info("Updated", { id: step.id });

      const response: ItemResponse<typeof step> = {
        data: step,
      };

      return res.status(200).send(response);
    } catch (error: unknown) {
      const domainError = getDomainError(error);
      if (domainError) {
        return res.status(domainError.code).send(domainError.response);
      }

      logger.error("Error while updating", {
        id: Number(req.params.id),
        body: req.body,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });

      const errorBody = ErrorCodes(
        error instanceof Error ? error : new Error(String(error))
      );
      return res.status(errorBody.code).send(errorBody.response);
    }
  }

  public async delete(
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<Response> {
    try {
      const { params } = req;
      const id = Number(params.id);

      const step = await stepService.delete(
        id,
        undefined,
        getOwnerFilter(req),
      );
      logger.info("Deleted", { id: step.id });

      const response: DeleteResponse = {
        deleted: true,
        id: step.id!,
      };

      return res.status(200).send(response);
    } catch (error: unknown) {
      const domainError = getDomainError(error);
      if (domainError) {
        return res.status(domainError.code).send(domainError.response);
      }

      logger.error("Error while deleting", {
        id: Number(req.params.id),
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });

      const errorBody = ErrorCodes(
        error instanceof Error ? error : new Error(String(error))
      );
      return res.status(errorBody.code).send(errorBody.response);
    }
  }
}
