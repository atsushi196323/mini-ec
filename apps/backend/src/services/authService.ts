import bcrypt from 'bcryptjs';

import type { User, UserDto, RegisterDto, LoginDto } from '../types/user';

let users: User[] = [
  {
    id: '1',
    email: 'admin@example.com',
    password: '$2b$10$i1qj9xnvXxinodNNAeTDy.8OreBLDG9mnTUvZ6Vy.1kdGsmwXCltC', // password: admin123
    name: 'Admin User',
    role: 'admin' as const,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01')
  },
  {
    id: '2',
    email: 'user@example.com',
    password: '$2b$10$3fwT8rwQJzFKFpX.bHtHKuZ1GOAP1Lbp9Uf7o9q1c0WdfVkCWdkd6', // password: user123
    name: 'Regular User',
    role: 'user' as const,
    createdAt: new Date('2024-01-02'),
    updatedAt: new Date('2024-01-02')
  }
];

let nextUserId = 3;
const refreshTokenStore: Map<string, string> = new Map();

export class AuthService {
  async register(dto: RegisterDto): Promise<User> {
    const existingUser = users.find(u => u.email === dto.email);
    if (existingUser) {
      throw new Error('Email already registered');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    
    const newUser: User = {
      id: String(nextUserId++),
      email: dto.email,
      password: hashedPassword,
      name: dto.name,
      role: 'user' as const,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    users.push(newUser);
    return newUser;
  }

  async login(dto: LoginDto): Promise<User | null> {
    const user = users.find(u => u.email === dto.email);
    if (!user) {
      return null;
    }

    const isValidPassword = await bcrypt.compare(dto.password, user.password);
    if (!isValidPassword) {
      return null;
    }

    return user;
  }

  getUserById(id: string): User | null {
    return users.find(u => u.id === id) ?? null;
  }

  getUserByEmail(email: string): User | null {
    return users.find(u => u.email === email) ?? null;
  }

  updateUser(id: string, updates: Partial<User>): User | null {
    const index = users.findIndex(u => u.id === id);
    if (index === -1) {
      return null;
    }

    const updatedUser = {
      ...users[index],
      ...updates,
      id: users[index].id,
      password: users[index].password,
      updatedAt: new Date()
    };

    users[index] = updatedUser;
    return updatedUser;
  }

  async changePassword(userId: string, oldPassword: string, newPassword: string): Promise<boolean> {
    const user = users.find(u => u.id === userId);
    if (!user) {
      return false;
    }

    const isValidPassword = await bcrypt.compare(oldPassword, user.password);
    if (!isValidPassword) {
      return false;
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    user.updatedAt = new Date();
    
    return true;
  }

  deleteUser(id: string): boolean {
    const index = users.findIndex(u => u.id === id);
    if (index === -1) {
      return false;
    }

    users.splice(index, 1);
    return true;
  }

  storeRefreshToken(userId: string, refreshToken: string): void {
    refreshTokenStore.set(refreshToken, userId);
  }

  validateRefreshToken(refreshToken: string): string | null {
    return refreshTokenStore.get(refreshToken) ?? null;
  }

  revokeRefreshToken(refreshToken: string): void {
    refreshTokenStore.delete(refreshToken);
  }

  revokeAllUserTokens(userId: string): void {
    for (const [token, uid] of refreshTokenStore.entries()) {
      if (uid === userId) {
        refreshTokenStore.delete(token);
      }
    }
  }

  sanitizeUser(user: User): UserDto {
    const { password: _password, ...userDto } = user;
    return userDto as UserDto;
  }

  resetDatabase(): void {
    users = [
      {
        id: '1',
        email: 'admin@example.com',
        password: '$2b$10$i1qj9xnvXxinodNNAeTDy.8OreBLDG9mnTUvZ6Vy.1kdGsmwXCltC',
        name: 'Admin User',
        role: 'admin' as const,
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2024-01-01')
      },
      {
        id: '2',
        email: 'user@example.com',
        password: '$2b$10$3fwT8rwQJzFKFpX.bHtHKuZ1GOAP1Lbp9Uf7o9q1c0WdfVkCWdkd6',
        name: 'Regular User',
        role: 'user' as const,
        createdAt: new Date('2024-01-02'),
        updatedAt: new Date('2024-01-02')
      }
    ];
    nextUserId = 3;
    refreshTokenStore.clear();
  }
}

export const authService = new AuthService();