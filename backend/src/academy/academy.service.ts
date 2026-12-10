import { Injectable, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { SupabaseService } from '../supabase/supabase.service.js';

export class CreateAcademyDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsOptional()
  location?: string;

  @IsString()
  @IsOptional()
  contact?: string;

  @IsString()
  @IsOptional()
  description?: string;
}

export interface AcademyProfile {
  id: string;
  name: string;
  location?: string | null;
  contact?: string | null;
  description?: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class AcademyService {
  private inMemoryAcademies = new Map<string, AcademyProfile>();

  constructor(private readonly supabaseService: SupabaseService) {}

  async createAcademy(userId: string, dto: CreateAcademyDto): Promise<AcademyProfile> {
    if (!dto.name || !dto.name.trim()) {
      throw new BadRequestException('Academy Name is required');
    }

    const academyId = randomUUID();
    const now = new Date().toISOString();
    const profile: AcademyProfile = {
      id: academyId,
      name: dto.name.trim(),
      location: dto.location?.trim() || null,
      contact: dto.contact?.trim() || null,
      description: dto.description?.trim() || null,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };

    this.inMemoryAcademies.set(academyId, profile);

    try {
      const client = this.supabaseService.getClient();
      if (client && client.from) {
        await client.from('academies').insert({
          id: academyId,
          name: profile.name,
          address: profile.location,
          phone: profile.contact,
        });

        if (userId) {
          await client.from('users').upsert({
            id: userId,
            academy_id: academyId,
            role: 'ADMIN',
          });
        }
      }
    } catch {
      // In-memory store active
    }

    return profile;
  }

  async getAcademyProfile(academyId?: string): Promise<AcademyProfile | null> {
    if (academyId && this.inMemoryAcademies.has(academyId)) {
      return this.inMemoryAcademies.get(academyId) || null;
    }

    try {
      const client = this.supabaseService.getClient();
      if (client && client.from) {
        let query = client.from('academies').select('*');
        if (academyId) {
          query = query.eq('id', academyId);
        }
        const { data, error } = await query.limit(1).maybeSingle();
        if (!error && data) {
          const profile: AcademyProfile = {
            id: data.id,
            name: data.name,
            location: data.address || null,
            contact: data.phone || data.email || null,
            description: data.description || null,
            status: data.status || 'ACTIVE',
            createdAt: data.created_at || new Date().toISOString(),
            updatedAt: data.updated_at || new Date().toISOString(),
          };
          this.inMemoryAcademies.set(profile.id, profile);
          return profile;
        }
      }
    } catch {
      // Ignore
    }

    if (academyId && this.inMemoryAcademies.has(academyId)) {
      return this.inMemoryAcademies.get(academyId) || null;
    }

    // If an academy was created in memory, return the first one if no id requested
    if (!academyId && this.inMemoryAcademies.size > 0) {
      return Array.from(this.inMemoryAcademies.values())[0];
    }

    return null;
  }
}
