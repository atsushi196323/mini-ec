import { UserService, UserServiceError, createUserService } from '../userService'

// Define interfaces locally to avoid import issues
interface User {
  id: string
  email: string
  name: string
  createdAt: Date
  updatedAt: Date
}

interface CreateUser {
  email: string
  name: string
}

interface UpdateUser {
  email?: string
  name?: string
}

// Helper function for testing UserService errors
const expectUserServiceError = async (
  promise: Promise<any>,
  expectedMessage: string,
  expectedStatusCode?: number
) => {
  await expect(promise).rejects.toThrow(UserServiceError);
  
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(UserServiceError);
    expect((error as UserServiceError).message).toBe(expectedMessage);
    if (expectedStatusCode) {
      expect((error as UserServiceError).statusCode).toBe(expectedStatusCode);
    }
  }
};

// Mock Prisma Client
const mockPrisma = {
  user: {
    create: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
  },
}

// Helper function for creating Prisma errors
const createMockPrismaError = (message: string, code?: string) => {
  const error = new Error(message);
  if (code) {
    (error as any).code = code;
  }
  return error;
};

describe('UserService', () => {
  let userService: UserService

  // Test data factories
  const createMockUser = (overrides: Partial<User> = {}): User => ({
    id: '123e4567-e89b-12d3-a456-426614174000',
    email: 'test@example.com',
    name: 'Test User',
    createdAt: new Date('2024-01-01T00:00:00Z'),
    updatedAt: new Date('2024-01-01T00:00:00Z'),
    ...overrides,
  });

  const createMockCreateUser = (overrides: Partial<CreateUser> = {}): CreateUser => ({
    email: 'test@example.com',
    name: 'Test User',
    ...overrides,
  });

  const createMockUpdateUser = (overrides: Partial<UpdateUser> = {}): UpdateUser => ({
    name: 'Updated User',
    ...overrides,
  });

  // Default test data
  let mockUser: User;
  let mockCreateUser: CreateUser;
  let mockUpdateUser: UpdateUser;

  beforeEach(() => {
    jest.clearAllMocks();
    userService = createUserService(mockPrisma as any);
    
    // Reset default test data for each test
    mockUser = createMockUser();
    mockCreateUser = createMockCreateUser();
    mockUpdateUser = createMockUpdateUser();
  })

  describe('createUser', () => {
    it('should create a user successfully', async () => {
      mockPrisma.user.create.mockResolvedValueOnce(mockUser)

      const result = await userService.createUser(mockCreateUser)

      expect(result).toEqual(mockUser)
      expect(mockPrisma.user.create).toHaveBeenCalledWith({
        data: {
          email: mockCreateUser.email,
          name: mockCreateUser.name,
        },
      })
    })

    it('should throw UserServiceError when email already exists', async () => {
      const uniqueConstraintError = createMockPrismaError('Unique constraint failed on the fields: (`email`)')
      mockPrisma.user.create.mockRejectedValue(uniqueConstraintError)

      await expectUserServiceError(
        userService.createUser(mockCreateUser),
        'User with this email already exists',
        409
      );
    })

    it('should throw UserServiceError on database error', async () => {
      const dbError = createMockPrismaError('Database connection failed')
      mockPrisma.user.create.mockRejectedValue(dbError)

      await expectUserServiceError(
        userService.createUser(mockCreateUser),
        'Failed to create user',
        500
      );
    })
  })

  describe('getUserById', () => {
    it('should return user when found', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(mockUser)

      const result = await userService.getUserById(mockUser.id)

      expect(result).toEqual(mockUser)
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: mockUser.id },
      })
    })

    it('should return null when user not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null)

      const result = await userService.getUserById('nonexistent-id')

      expect(result).toBeNull()
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'nonexistent-id' },
      })
    })

    it('should throw UserServiceError on database error', async () => {
      const dbError = createMockPrismaError('Database connection failed')
      mockPrisma.user.findUnique.mockRejectedValueOnce(dbError)

      await expectUserServiceError(
        userService.getUserById(mockUser.id),
        `Failed to fetch user with ID ${mockUser.id}`,
        500
      );
    })
  })

  describe('getUserByEmail', () => {
    it('should return user when found', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(mockUser)

      const result = await userService.getUserByEmail(mockUser.email)

      expect(result).toEqual(mockUser)
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: mockUser.email },
      })
    })

    it('should return null when user not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null)

      const result = await userService.getUserByEmail('nonexistent@example.com')

      expect(result).toBeNull()
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'nonexistent@example.com' },
      })
    })

    it('should throw UserServiceError on database error', async () => {
      const dbError = new Error('Database connection failed')
      mockPrisma.user.findUnique.mockRejectedValueOnce(dbError)

      await expect(userService.getUserByEmail(mockUser.email)).rejects.toThrow(UserServiceError)

      try {
        await userService.getUserByEmail(mockUser.email)
      } catch (error) {
        expect(error).toBeInstanceOf(UserServiceError)
        expect((error as UserServiceError).message).toBe(
          `Failed to fetch user with email ${mockUser.email}`,
        )
        expect((error as UserServiceError).statusCode).toBe(500)
      }
    })
  })

  describe('updateUser', () => {
    it('should update user successfully', async () => {
      const updatedPrismaUser = {
        ...mockUser,
        name: 'Updated User',
        updatedAt: new Date('2024-01-02T00:00:00Z'),
      }

      mockPrisma.user.findUnique.mockResolvedValueOnce(mockUser)
      mockPrisma.user.update.mockResolvedValueOnce(updatedPrismaUser)

      const result = await userService.updateUser(mockUser.id, mockUpdateUser)

      expect(result.name).toBe('Updated User')
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: mockUser.id },
      })
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: mockUser.id },
        data: { name: mockUpdateUser.name },
      })
    })

    it('should throw UserServiceError when user not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null)

      await expect(userService.updateUser(mockUser.id, mockUpdateUser)).rejects.toThrow(
        UserServiceError,
      )

      try {
        await userService.updateUser(mockUser.id, mockUpdateUser)
      } catch (error) {
        expect(error).toBeInstanceOf(UserServiceError)
        expect((error as UserServiceError).message).toBe(`User with ID ${mockUser.id} not found`)
        expect((error as UserServiceError).statusCode).toBe(404)
      }
    })

    it('should throw UserServiceError when email already exists', async () => {
      const uniqueConstraintError = new Error('Unique constraint failed on the fields: (`email`)')

      mockPrisma.user.findUnique.mockResolvedValue(mockUser)
      mockPrisma.user.update.mockRejectedValue(uniqueConstraintError)

      const updateData = { email: 'existing@example.com' }

      await expect(userService.updateUser(mockUser.id, updateData)).rejects.toThrow(UserServiceError)

      try {
        await userService.updateUser(mockUser.id, updateData)
      } catch (error) {
        expect(error).toBeInstanceOf(UserServiceError)
        expect((error as UserServiceError).message).toBe('User with this email already exists')
        expect((error as UserServiceError).statusCode).toBe(409)
      }
    })

    it('should update only provided fields', async () => {
      const updatedPrismaUser = {
        ...mockUser,
        name: 'Updated User',
      }

      mockPrisma.user.findUnique.mockResolvedValueOnce(mockUser)
      mockPrisma.user.update.mockResolvedValueOnce(updatedPrismaUser)

      await userService.updateUser(mockUser.id, { name: 'Updated User' })

      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: mockUser.id },
        data: { name: 'Updated User' },
      })
    })

    it('should update both email and name when provided', async () => {
      const updateData = { email: 'updated@example.com', name: 'Updated User' }
      const updatedPrismaUser = {
        ...mockUser,
        ...updateData,
      }

      mockPrisma.user.findUnique.mockResolvedValueOnce(mockUser)
      mockPrisma.user.update.mockResolvedValueOnce(updatedPrismaUser)

      await userService.updateUser(mockUser.id, updateData)

      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: mockUser.id },
        data: updateData,
      })
    })
  })

  describe('deleteUser', () => {
    it('should delete user successfully', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(mockUser)
      mockPrisma.user.delete.mockResolvedValueOnce(mockUser)

      await userService.deleteUser(mockUser.id)

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: mockUser.id },
      })
      expect(mockPrisma.user.delete).toHaveBeenCalledWith({
        where: { id: mockUser.id },
      })
    })

    it('should throw UserServiceError when user not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null)

      await expect(userService.deleteUser(mockUser.id)).rejects.toThrow(UserServiceError)

      try {
        await userService.deleteUser(mockUser.id)
      } catch (error) {
        expect(error).toBeInstanceOf(UserServiceError)
        expect((error as UserServiceError).message).toBe(`User with ID ${mockUser.id} not found`)
        expect((error as UserServiceError).statusCode).toBe(404)
      }
    })

    it('should throw UserServiceError on database error', async () => {
      const dbError = new Error('Database connection failed')

      mockPrisma.user.findUnique.mockResolvedValue(mockUser)
      mockPrisma.user.delete.mockRejectedValue(dbError)

      await expect(userService.deleteUser(mockUser.id)).rejects.toThrow(UserServiceError)

      try {
        await userService.deleteUser(mockUser.id)
      } catch (error) {
        expect(error).toBeInstanceOf(UserServiceError)
        expect((error as UserServiceError).message).toBe(
          `Failed to delete user with ID ${mockUser.id}`,
        )
        expect((error as UserServiceError).statusCode).toBe(500)
      }
    })
  })

  describe('getAllUsers', () => {
    const mockUsers = [
      mockUser,
      {
        ...mockUser,
        id: '456e7890-e89b-12d3-a456-426614174001',
        email: 'user2@example.com',
        name: 'User Two',
      },
    ]

    it('should return all users with default pagination', async () => {
      mockPrisma.user.findMany.mockResolvedValueOnce(mockUsers)
      mockPrisma.user.count.mockResolvedValueOnce(2)

      const result = await userService.getAllUsers()

      expect(result.users).toHaveLength(2)
      expect(result.total).toBe(2)
      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        skip: 0,
        take: 20,
        orderBy: { createdAt: 'desc' },
      })
      expect(mockPrisma.user.count).toHaveBeenCalled()
    })

    it('should return users with custom pagination and sorting', async () => {
      mockPrisma.user.findMany.mockResolvedValueOnce([mockUser])
      mockPrisma.user.count.mockResolvedValueOnce(2)

      const options = {
        skip: 1,
        take: 1,
        orderBy: 'name' as const,
        orderDirection: 'asc' as const,
      }

      const result = await userService.getAllUsers(options)

      expect(result.users).toHaveLength(1)
      expect(result.total).toBe(2)
      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        skip: 1,
        take: 1,
        orderBy: { name: 'asc' },
      })
    })

    it('should throw UserServiceError on database error', async () => {
      const dbError = new Error('Database connection failed')
      mockPrisma.user.findMany.mockRejectedValueOnce(dbError)

      await expect(userService.getAllUsers()).rejects.toThrow(UserServiceError)

      try {
        await userService.getAllUsers()
      } catch (error) {
        expect(error).toBeInstanceOf(UserServiceError)
        expect((error as UserServiceError).message).toBe('Failed to fetch users')
        expect((error as UserServiceError).statusCode).toBe(500)
      }
    })
  })

  describe('searchUsers', () => {
    const mockUsers = [mockUser]

    it('should search users by name and email', async () => {
      mockPrisma.user.findMany.mockResolvedValueOnce(mockUsers)

      const result = await userService.searchUsers('test')

      expect(result).toHaveLength(1)
      expect(result[0]).toEqual(mockUser)
      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        where: {
          OR: [
            { name: { contains: 'test', mode: 'insensitive' } },
            { email: { contains: 'test', mode: 'insensitive' } },
          ],
        },
        skip: 0,
        take: 10,
        orderBy: { name: 'asc' },
      })
    })

    it('should return empty array for empty query', async () => {
      const result = await userService.searchUsers('')

      expect(result).toEqual([])
      expect(mockPrisma.user.findMany).not.toHaveBeenCalled()
    })

    it('should return empty array for whitespace-only query', async () => {
      const result = await userService.searchUsers('   ')

      expect(result).toEqual([])
      expect(mockPrisma.user.findMany).not.toHaveBeenCalled()
    })

    it('should use custom pagination options', async () => {
      mockPrisma.user.findMany.mockResolvedValueOnce(mockUsers)

      await userService.searchUsers('test', { skip: 5, take: 5 })

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        where: {
          OR: [
            { name: { contains: 'test', mode: 'insensitive' } },
            { email: { contains: 'test', mode: 'insensitive' } },
          ],
        },
        skip: 5,
        take: 5,
        orderBy: { name: 'asc' },
      })
    })

    it('should throw UserServiceError on database error', async () => {
      const dbError = new Error('Database connection failed')
      mockPrisma.user.findMany.mockRejectedValueOnce(dbError)

      await expect(userService.searchUsers('test')).rejects.toThrow(UserServiceError)

      try {
        await userService.searchUsers('test')
      } catch (error) {
        expect(error).toBeInstanceOf(UserServiceError)
        expect((error as UserServiceError).message).toBe('Failed to search users')
        expect((error as UserServiceError).statusCode).toBe(500)
      }
    })
  })

  describe('UserServiceError', () => {
    it('should create error with all properties', () => {
      const originalError = new Error('Original error')
      const error = new UserServiceError('Test error', 400, originalError)

      expect(error.message).toBe('Test error')
      expect(error.name).toBe('UserServiceError')
      expect(error.statusCode).toBe(400)
      expect(error.originalError).toBe(originalError)
    })

    it('should create error without optional properties', () => {
      const error = new UserServiceError('Test error')

      expect(error.message).toBe('Test error')
      expect(error.name).toBe('UserServiceError')
      expect(error.statusCode).toBeUndefined()
      expect(error.originalError).toBeUndefined()
    })
  })

  describe('Edge cases and data mapping', () => {
    it('should properly map Prisma user to domain user', async () => {
      const prismaUserWithExtraFields = {
        ...mockUser,
        // Simulate additional Prisma fields that shouldn't be in the domain model
        version: 1,
        internalId: 12345,
      }

      mockPrisma.user.findUnique.mockResolvedValueOnce(prismaUserWithExtraFields)

      const result = await userService.getUserById(mockUser.id)

      expect(result).toEqual(mockUser)
      expect(result).toHaveProperty('id')
      expect(result).toHaveProperty('email')
      expect(result).toHaveProperty('name')
      expect(result).toHaveProperty('createdAt')
      expect(result).toHaveProperty('updatedAt')

      // Ensure extra fields are not included
      expect(result).not.toHaveProperty('version')
      expect(result).not.toHaveProperty('internalId')
    })

    it('should handle concurrent operations correctly', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mockUser)

      const promises = [
        userService.getUserById(mockUser.id),
        userService.getUserById(mockUser.id),
        userService.getUserById(mockUser.id),
      ]

      const results = await Promise.all(promises)

      expect(results).toHaveLength(3)
      results.forEach((result: User | null) => {
        expect(result).toEqual(mockUser)
      })
      expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(3)
    })

    it('should handle empty update data gracefully', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(mockUser)
      mockPrisma.user.update.mockResolvedValueOnce(mockUser)

      await userService.updateUser(mockUser.id, {})

      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: mockUser.id },
        data: {},
      })
    })

    it('should handle large result sets in getAllUsers', async () => {
      const largeUserSet = Array.from({ length: 100 }, (_, i) => ({
        ...mockUser,
        id: `user-${i}`,
        email: `user${i}@example.com`,
        name: `User ${i}`,
      }))

      mockPrisma.user.findMany.mockResolvedValueOnce(largeUserSet)
      mockPrisma.user.count.mockResolvedValueOnce(1000)

      const result = await userService.getAllUsers({
        skip: 0,
        take: 100,
      })

      expect(result.users).toHaveLength(100)
      expect(result.total).toBe(1000)
    })

    it('should handle special characters in search queries', async () => {
      const specialCharQuery = 'test@domain.com with \'quotes\' and "double quotes"'
      mockPrisma.user.findMany.mockResolvedValueOnce([mockUser])

      await userService.searchUsers(specialCharQuery)

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        where: {
          OR: [
            { name: { contains: specialCharQuery, mode: 'insensitive' } },
            { email: { contains: specialCharQuery, mode: 'insensitive' } },
          ],
        },
        skip: 0,
        take: 10,
        orderBy: { name: 'asc' },
      })
    })
  })

  describe('Database transaction scenarios', () => {
    it('should handle database constraint violations gracefully', async () => {
      const constraintError = new Error('Foreign key constraint failed')
      mockPrisma.user.delete.mockRejectedValue(constraintError)
      mockPrisma.user.findUnique.mockResolvedValue(mockUser)

      await expect(userService.deleteUser(mockUser.id)).rejects.toThrow(UserServiceError)

      try {
        await userService.deleteUser(mockUser.id)
      } catch (error) {
        expect((error as UserServiceError).statusCode).toBe(500)
        expect((error as UserServiceError).originalError).toBe(constraintError)
      }
    })

    it('should handle connection timeouts', async () => {
      const timeoutError = new Error('Connection timeout')
      mockPrisma.user.findUnique.mockRejectedValue(timeoutError)

      await expect(userService.getUserById(mockUser.id)).rejects.toThrow(UserServiceError)

      try {
        await userService.getUserById(mockUser.id)
      } catch (error) {
        expect((error as UserServiceError).message).toContain('Failed to fetch user')
        expect((error as UserServiceError).originalError).toBe(timeoutError)
      }
    })
  })
})
