import type { NextFunction, Request, Response } from 'express';
import {
  findUserBySessionToken,
  type AuthenticatedOperator,
} from '../db/users.ts';

export interface AuthRequest extends Request {
  user?: AuthenticatedOperator;
  dbUserId?: number;
  sessionToken?: string;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentification requise.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length < 20 || token.length > 256 || /\s/.test(token)) {
    return res.status(401).json({ error: 'Jeton d\'authentification invalide.' });
  }

  try {
    const operator = await findUserBySessionToken(token);
    if (!operator) {
      return res
        .status(401)
        .json({ error: 'Session expirée, compte désactivé ou jeton invalide.' });
    }

    req.user = operator;
    req.dbUserId = operator.id;
    req.sessionToken = token;
    next();
  } catch (error) {
    console.error('Error verifying PostgreSQL session token:', error);
    return res.status(500).json({ error: 'Erreur lors de la vérification de session.' });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentification requise.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      error: 'Action réservée exclusivement à l\'administrateur.',
    });
  }
  next();
};
