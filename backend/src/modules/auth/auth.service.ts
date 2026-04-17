import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { getRedisClient } from '../../config/redis';
import { AuthRepository } from './auth.repository';
import type { UserDocument } from './auth.model';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  userId: string;
}

export interface JwtPayload {
  userId: string;
  email: string;
  iat?: number;
  exp?: number;
}

export class UnauthorizedException extends Error {
  statusCode = 401;
  constructor(message = 'Unauthorized') {
    super(message);
    this.name = 'UnauthorizedException';
  }
}

export class ConflictException extends Error {
  statusCode = 409;
  constructor(message = 'Conflict') {
    super(message);
    this.name = 'ConflictException';
  }
}

const BCRYPT_ROUNDS = 12;
const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL = '7d';
const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

export class AuthService {
  private repo = new AuthRepository();

  private signAccessToken(userId: string, email: string): string {
    return jwt.sign({ userId, email }, env.JWT_SECRET, { expiresIn: ACCESS_TOKEN_TTL });
  }

  private signRefreshToken(userId: string, email: string): string {
    return jwt.sign({ userId, email }, env.JWT_REFRESH_SECRET, { expiresIn: REFRESH_TOKEN_TTL });
  }

  async register(dto: { email: string; password: string }): Promise<AuthResponse> {
    const existing = await this.repo.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.repo.createUser({ email: dto.email, passwordHash });

    const accessToken = this.signAccessToken(String(user._id), user.email);
    const refreshToken = this.signRefreshToken(String(user._id), user.email);
    const refreshHash = await bcrypt.hash(refreshToken, BCRYPT_ROUNDS);
    await this.repo.updateRefreshToken(String(user._id), refreshHash);

    return { accessToken, refreshToken, userId: String(user._id) };
  }

  async login(dto: { email: string; password: string }): Promise<AuthResponse> {
    const user = await this.repo.findByEmail(dto.email);
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const accessToken = this.signAccessToken(String(user._id), user.email);
    const refreshToken = this.signRefreshToken(String(user._id), user.email);
    const refreshHash = await bcrypt.hash(refreshToken, BCRYPT_ROUNDS);
    await this.repo.updateRefreshToken(String(user._id), refreshHash);

    return { accessToken, refreshToken, userId: String(user._id) };
  }

  async refreshToken(token: string): Promise<AuthResponse> {
    let payload: JwtPayload;
    try {
      payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as JwtPayload;
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.repo.findById(payload.userId);
    if (!user || !user.refreshToken) throw new UnauthorizedException('Session not found');

    const valid = await bcrypt.compare(token, user.refreshToken);
    if (!valid) throw new UnauthorizedException('Refresh token mismatch');

    const accessToken = this.signAccessToken(String(user._id), user.email);
    const newRefreshToken = this.signRefreshToken(String(user._id), user.email);
    const refreshHash = await bcrypt.hash(newRefreshToken, BCRYPT_ROUNDS);
    await this.repo.updateRefreshToken(String(user._id), refreshHash);

    return { accessToken, refreshToken: newRefreshToken, userId: String(user._id) };
  }

  async logout(userId: string, accessToken: string): Promise<void> {
    const redis = getRedisClient();
    let ttl = 15 * 60; // default 15 min
    try {
      const decoded = jwt.decode(accessToken) as JwtPayload | null;
      if (decoded?.exp) {
        ttl = Math.max(0, decoded.exp - Math.floor(Date.now() / 1000));
      }
    } catch { /* ignore */ }

    await redis.setex(`blacklist:${accessToken}`, ttl, '1');
    await this.repo.updateRefreshToken(userId, null);
  }

  async validateToken(token: string): Promise<JwtPayload> {
    try {
      const payload = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
      const redis = getRedisClient();
      const blacklisted = await redis.get(`blacklist:${token}`);
      if (blacklisted) throw new UnauthorizedException('Token has been revoked');
      return payload;
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
