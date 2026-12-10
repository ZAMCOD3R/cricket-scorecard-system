import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';

@Injectable()
export class UsersService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async findAll() {
    const client = this.supabaseService.getAdminClient();
    const { data, error } = await client.from('users').select('*');
    if (error) {
      return [];
    }
    return data;
  }

  async findOne(id: string) {
    const client = this.supabaseService.getAdminClient();
    const { data, error } = await client.from('users').select('*').eq('id', id).single();
    if (error) {
      return null;
    }
    return data;
  }
}
