import { 
  generateToken, 
  generateRefreshToken, 
  verifyRefreshToken 
} from '../middlewares/auth.middleware';
import { authService } from '../services/authService';

import type { RegisterDto, LoginDto, RefreshTokenDto, TokenPayload } from '../types/user';
import type { Request, Response, NextFunction } from 'express';

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto = req.body as RegisterDto;

      if (!dto.email || !dto.password || !dto.name) {
        res.status(400).json({ error: 'Email, password, and name are required' });
        return;
      }

      if (dto.password.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters' });
        return;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(dto.email)) {
        res.status(400).json({ error: 'Invalid email format' });
        return;
      }

      try {
        const user = await authService.register(dto);
        const userDto = authService.sanitizeUser(user);
        
        const tokenPayload: TokenPayload = {
          userId: user.id,
          email: user.email,
          role: user.role
        };

        const token = generateToken(tokenPayload);
        const refreshToken = generateRefreshToken(tokenPayload);
        
        authService.storeRefreshToken(user.id, refreshToken);

        res.status(201).json({
          user: userDto,
          token,
          refreshToken
        });
      } catch (error: unknown) {
        if (error instanceof Error && error.message === 'Email already registered') {
          res.status(409).json({ error: 'Email already registered' });
          return;
        }
        throw error;
      }
    } catch (error) {
      next(error);
    }
  }

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto: LoginDto = req.body;

      if (!dto.email || !dto.password) {
        res.status(400).json({ error: 'Email and password are required' });
        return;
      }

      const user = await authService.login(dto);
      
      if (!user) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
      }

      const userDto = authService.sanitizeUser(user);
      
      const tokenPayload: TokenPayload = {
        userId: user.id,
        email: user.email,
        role: user.role
      };

      const token = generateToken(tokenPayload);
      const refreshToken = generateRefreshToken(tokenPayload);
      
      authService.storeRefreshToken(user.id, refreshToken);

      res.json({
        user: userDto,
        token,
        refreshToken
      });
    } catch (error) {
      next(error);
    }
  }

  async refreshToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dto: RefreshTokenDto = req.body;

      if (!dto.refreshToken) {
        res.status(400).json({ error: 'Refresh token is required' });
        return;
      }

      try {
        const payload = verifyRefreshToken(dto.refreshToken);
        const storedUserId = authService.validateRefreshToken(dto.refreshToken);

        if (!storedUserId || storedUserId !== payload.userId) {
          res.status(403).json({ error: 'Invalid refresh token' });
          return;
        }

        const user = authService.getUserById(payload.userId);
        
        if (!user) {
          res.status(404).json({ error: 'User not found' });
          return;
        }

        const newTokenPayload: TokenPayload = {
          userId: user.id,
          email: user.email,
          role: user.role
        };

        const newToken = generateToken(newTokenPayload);
        const newRefreshToken = generateRefreshToken(newTokenPayload);

        authService.revokeRefreshToken(dto.refreshToken);
        authService.storeRefreshToken(user.id, newRefreshToken);

        res.json({
          token: newToken,
          refreshToken: newRefreshToken
        });
      } catch {
        res.status(403).json({ error: 'Invalid or expired refresh token' });
        return;
      }
    } catch (error) {
      next(error);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { refreshToken } = req.body;

      if (refreshToken) {
        authService.revokeRefreshToken(refreshToken);
      }

      if (req.user) {
        authService.revokeAllUserTokens(req.user.userId);
      }

      res.json({ message: 'Logged out successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const user = authService.getUserById(req.user.userId);
      
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const userDto = authService.sanitizeUser(user);
      res.json(userDto);
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const { name, email } = req.body;
      const updates: Partial<{ name: string; email: string }> = {};

      if (name) updates.name = name;
      if (email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
          res.status(400).json({ error: 'Invalid email format' });
          return;
        }

        const existingUser = authService.getUserByEmail(email);
        if (existingUser && existingUser.id !== req.user.userId) {
          res.status(409).json({ error: 'Email already in use' });
          return;
        }
        updates.email = email;
      }

      const user = authService.updateUser(req.user.userId, updates);
      
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const userDto = authService.sanitizeUser(user);
      res.json(userDto);
    } catch (error) {
      next(error);
    }
  }

  async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const { oldPassword, newPassword } = req.body;

      if (!oldPassword || !newPassword) {
        res.status(400).json({ error: 'Old password and new password are required' });
        return;
      }

      if (newPassword.length < 6) {
        res.status(400).json({ error: 'New password must be at least 6 characters' });
        return;
      }

      const success = await authService.changePassword(
        req.user.userId,
        oldPassword,
        newPassword
      );

      if (!success) {
        res.status(401).json({ error: 'Invalid old password' });
        return;
      }

      authService.revokeAllUserTokens(req.user.userId);

      res.json({ message: 'Password changed successfully' });
    } catch (error) {
      next(error);
    }
  }

  async deleteAccount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const { password } = req.body;

      if (!password) {
        res.status(400).json({ error: 'Password confirmation required' });
        return;
      }

      const user = authService.getUserById(req.user.userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const validCredentials = await authService.login({
        email: user.email,
        password
      });

      if (!validCredentials) {
        res.status(401).json({ error: 'Invalid password' });
        return;
      }

      authService.revokeAllUserTokens(req.user.userId);
      authService.deleteUser(req.user.userId);

      res.json({ message: 'Account deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();