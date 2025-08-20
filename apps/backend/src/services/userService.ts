// Mock Prisma types for development
interface PrismaUser {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

interface PrismaClient {
  user: {
    create: (args: any) => Promise<PrismaUser>;
    findUnique: (args: any) => Promise<PrismaUser | null>;
    update: (args: any) => Promise<PrismaUser>;
    delete: (args: any) => Promise<PrismaUser>;
    findMany: (args: any) => Promise<PrismaUser[]>;
    count: (args?: any) => Promise<number>;
  };
}

// Local type definitions to avoid import issues
interface User {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

interface CreateUser {
  email: string;
  name: string;
}

interface UpdateUser {
  email?: string;
  name?: string;
}

export class UserServiceError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'UserServiceError';
  }
}

export class UserService {
  constructor(private readonly prisma: PrismaClient) {}

  async createUser(userData: CreateUser): Promise<User> {
    try {
      const user = await this.prisma.user.create({
        data: {
          email: userData.email,
          name: userData.name,
        },
      });
      return this.mapPrismaUserToUser(user);
    } catch (error) {
      if (error instanceof Error && error.message.includes('Unique constraint failed')) {
          throw new UserServiceError(
            'User with this email already exists',
            409,
            error
          );
        }
      throw new UserServiceError(
        'Failed to create user',
        500,
        error as Error
      );
    }
  }

  async getUserById(id: string): Promise<User | null> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id },
      });
      
      if (!user) {
        return null;
      }
      
      return this.mapPrismaUserToUser(user);
    } catch (error) {
      throw new UserServiceError(
        `Failed to fetch user with ID ${id}`,
        500,
        error as Error
      );
    }
  }

  async getUserByEmail(email: string): Promise<User | null> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { email },
      });
      
      if (!user) {
        return null;
      }
      
      return this.mapPrismaUserToUser(user);
    } catch (error) {
      throw new UserServiceError(
        `Failed to fetch user with email ${email}`,
        500,
        error as Error
      );
    }
  }

  async updateUser(id: string, userData: UpdateUser): Promise<User> {
    try {
      const existingUser = await this.prisma.user.findUnique({
        where: { id },
      });

      if (!existingUser) {
        throw new UserServiceError(
          `User with ID ${id} not found`,
          404
        );
      }

      const updateData: any = {};
      if (userData.email !== undefined) {
        updateData.email = userData.email;
      }
      if (userData.name !== undefined) {
        updateData.name = userData.name;
      }

      const user = await this.prisma.user.update({
        where: { id },
        data: updateData,
      });

      return this.mapPrismaUserToUser(user);
    } catch (error) {
      if (error instanceof UserServiceError) {
        throw error;
      }
      
      if (error instanceof Error && error.message.includes('Unique constraint failed')) {
          throw new UserServiceError(
            'User with this email already exists',
            409,
            error
          );
        }
      
      throw new UserServiceError(
        `Failed to update user with ID ${id}`,
        500,
        error as Error
      );
    }
  }

  async deleteUser(id: string): Promise<void> {
    try {
      const existingUser = await this.prisma.user.findUnique({
        where: { id },
      });

      if (!existingUser) {
        throw new UserServiceError(
          `User with ID ${id} not found`,
          404
        );
      }

      await this.prisma.user.delete({
        where: { id },
      });
    } catch (error) {
      if (error instanceof UserServiceError) {
        throw error;
      }
      
      throw new UserServiceError(
        `Failed to delete user with ID ${id}`,
        500,
        error as Error
      );
    }
  }

  async getAllUsers(options?: {
    skip?: number;
    take?: number;
    orderBy?: 'name' | 'email' | 'createdAt';
    orderDirection?: 'asc' | 'desc';
  }): Promise<{
    users: User[];
    total: number;
  }> {
    try {
      const { skip = 0, take = 20, orderBy = 'createdAt', orderDirection = 'desc' } = options || {};

      const [users, total] = await Promise.all([
        this.prisma.user.findMany({
          skip,
          take,
          orderBy: { [orderBy]: orderDirection },
        }),
        this.prisma.user.count(),
      ]);

      return {
        users: users.map(user => this.mapPrismaUserToUser(user)),
        total,
      };
    } catch (error) {
      throw new UserServiceError(
        'Failed to fetch users',
        500,
        error as Error
      );
    }
  }

  async searchUsers(query: string, options?: {
    skip?: number;
    take?: number;
  }): Promise<User[]> {
    try {
      if (!query.trim()) {
        return [];
      }

      const { skip = 0, take = 10 } = options || {};

      const users = await this.prisma.user.findMany({
        where: {
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { email: { contains: query, mode: 'insensitive' } },
          ],
        },
        skip,
        take,
        orderBy: { name: 'asc' },
      });

      return users.map(user => this.mapPrismaUserToUser(user));
    } catch (error) {
      throw new UserServiceError(
        'Failed to search users',
        500,
        error as Error
      );
    }
  }

  private mapPrismaUserToUser(prismaUser: PrismaUser): User {
    return {
      id: prismaUser.id,
      email: prismaUser.email,
      name: prismaUser.name,
      createdAt: prismaUser.createdAt,
      updatedAt: prismaUser.updatedAt,
    };
  }
}

// Default instance using global Prisma client
let prismaClient: PrismaClient;

export const getUserService = (): UserService => {
  if (!prismaClient) {
    // This would be replaced with actual Prisma client in production
    prismaClient = {} as PrismaClient;
  }
  return new UserService(prismaClient);
};

export const createUserService = (prisma: PrismaClient): UserService => {
  return new UserService(prisma);
};