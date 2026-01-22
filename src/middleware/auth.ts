// ============================================================================
// MINUTESMASTER - JWT AUTHENTICATION MIDDLEWARE
// ============================================================================

import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AuthenticatedRequest, JwtPayload, UserRole } from '../types';
import { queryOne } from '../config/database';

// ============================================================================
// CONFIGURATION
// ============================================================================

const JWT_SECRET: string = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
const JWT_EXPIRES_IN: string | number = process.env.JWT_EXPIRES_IN || '24h';

// ============================================================================
// JWT HELPER FUNCTIONS
// ============================================================================

/**
 * Generate JWT token for a user
 */
export const generateToken = (payload: Omit<JwtPayload, 'iat' | 'exp'>): string => {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions);
};

/**
 * Verify and decode JWT token
 */
export const verifyToken = (token: string): JwtPayload | null => {
  try {
    return jwt.verify(token, JWT_SECRET) as JwtPayload;
  } catch (error) {
    return null;
  }
};

/**
 * Extract token from Authorization header
 */
const extractToken = (req: AuthenticatedRequest): string | null => {
  const authHeader = req.headers.authorization;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }
  
  // Also check cookies for browser requests
  if (req.cookies?.token) {
    return req.cookies.token;
  }
  
  return null;
};

// ============================================================================
// AUTHENTICATION MIDDLEWARE
// ============================================================================

/**
 * Require valid JWT token for protected routes
 */
export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractToken(req);
    
    if (!token) {
      res.status(401).json({
        success: false,
        error: 'Authentication required. Please provide a valid token.'
      });
      return;
    }
    
    const decoded = verifyToken(token);
    
    if (!decoded) {
      res.status(401).json({
        success: false,
        error: 'Invalid or expired token. Please login again.'
      });
      return;
    }
    
    // Verify user still exists and is active
    const user = await queryOne<{
      id: string;
      email: string;
      full_name: string;
      role: UserRole;
      is_active: boolean;
    }>(
      'SELECT id, email, full_name, role, is_active FROM users WHERE id = $1',
      [decoded.userId]
    );
    
    if (!user || !user.is_active) {
      res.status(401).json({
        success: false,
        error: 'User account not found or deactivated.'
      });
      return;
    }
    
    // Attach user to request
    req.user = {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role
    };
    
    next();
  } catch (error) {
    console.error('❌ [AUTH] Authentication error:', error);
    res.status(500).json({
      success: false,
      error: 'Authentication failed. Please try again.'
    });
  }
};

/**
 * Optional authentication - doesn't fail if no token
 */
export const optionalAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractToken(req);
    
    if (token) {
      const decoded = verifyToken(token);
      
      if (decoded) {
        const user = await queryOne<{
          id: string;
          email: string;
          full_name: string;
          role: UserRole;
          is_active: boolean;
        }>(
          'SELECT id, email, full_name, role, is_active FROM users WHERE id = $1',
          [decoded.userId]
        );
        
        if (user && user.is_active) {
          req.user = {
            id: user.id,
            email: user.email,
            full_name: user.full_name,
            role: user.role
          };
        }
      }
    }
    
    next();
  } catch (error) {
    // Silently continue without auth
    next();
  }
};

/**
 * Require specific role(s) for route access
 */
export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required.'
      });
      return;
    }
    
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: 'Insufficient permissions. Access denied.'
      });
      return;
    }
    
    next();
  };
};

/**
 * Require user to be the owner of a resource or admin
 */
export const requireOwnerOrAdmin = (getOwnerId: (req: AuthenticatedRequest) => Promise<string | null>) => {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Authentication required.'
        });
        return;
      }
      
      // Admins can access anything
      if (req.user.role === UserRole.ADMIN) {
        next();
        return;
      }
      
      const ownerId = await getOwnerId(req);
      
      if (ownerId !== req.user.id) {
        res.status(403).json({
          success: false,
          error: 'You can only modify your own resources.'
        });
        return;
      }
      
      next();
    } catch (error) {
      console.error('❌ [AUTH] Owner check error:', error);
      res.status(500).json({
        success: false,
        error: 'Authorization check failed.'
      });
    }
  };
};

// ============================================================================
// EXPORTS
// ============================================================================

export { JWT_SECRET, JWT_EXPIRES_IN };
