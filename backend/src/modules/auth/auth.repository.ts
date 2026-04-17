import User, { UserDocument } from './auth.model';

export interface IAuthRepository {
  createUser(data: { email: string; passwordHash: string }): Promise<UserDocument>;
  findByEmail(email: string): Promise<UserDocument | null>;
  findById(id: string): Promise<UserDocument | null>;
  updateRefreshToken(userId: string, token: string | null): Promise<void>;
}

export class AuthRepository implements IAuthRepository {
  async createUser(data: { email: string; passwordHash: string }): Promise<UserDocument> {
    return User.create(data);
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return User.findOne({ email: email.toLowerCase() }).exec();
  }

  async findById(id: string): Promise<UserDocument | null> {
    return User.findById(id).exec();
  }

  async updateRefreshToken(userId: string, token: string | null): Promise<void> {
    await User.findByIdAndUpdate(userId, { refreshToken: token }).exec();
  }
}
