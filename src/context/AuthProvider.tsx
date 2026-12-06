import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';

function toRoomListingRow(listingData: Record<string, unknown>) {
  return {
    city_id: listingData.cityId ?? listingData.city_id,
    city_name: listingData.cityName ?? listingData.city_name,
    title: listingData.title,
    description: listingData.description,
    room_type: listingData.roomType ?? listingData.room_type,
    rent: listingData.rent,
    deposit: listingData.deposit,
    available_from: listingData.availableFrom ?? listingData.available_from,
    amenities: listingData.amenities,
    flatmate_preferences:
      listingData.flatmatePreferences ?? listingData.flatmate_preferences,
    house_rules: listingData.houseRules ?? listingData.house_rules,
    image_urls: listingData.imageUrls ?? listingData.image_urls,
    is_active: listingData.isActive ?? listingData.is_active,
  };
}

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  emailConfirmed: boolean;

  signInWithPassword: (params: {
    email: string;
    password: string;
  }) => Promise<{ error?: Error } | void>;

  signUpWithPassword: (params: {
    email: string;
    password: string;
    data?: Record<string, unknown>;
  }) => Promise<{ error?: Error } | void>;

  signInWithGoogle: () => Promise<{ error?: Error } | void>;
  signInWithGitHub: () => Promise<{ error?: Error } | void>;
  signOut: () => Promise<void>;
  resendConfirmation: (email: string) => Promise<{ error?: Error } | void>;

  getProfile: () => Promise<{ data?: any; error?: Error }>;
  updateProfile: (profileData: any) => Promise<{ error?: Error } | void>;

  getUsersByLocation: (
    location: string
  ) => Promise<{ data?: any[]; error?: Error }>;

  getProfileByUserId: (
    userId: string
  ) => Promise<{ data?: any; error?: Error }>;

  createConversation: (
    otherUserId: string
  ) => Promise<{ data?: any; error?: Error }>;

  getConversations: () => Promise<{ data?: any[]; error?: Error }>;
  getMessages: (
    conversationId: string
  ) => Promise<{ data?: any[]; error?: Error }>;

  sendMessage: (
    conversationId: string,
    content: string
  ) => Promise<{ error?: Error } | void>;

  markMessagesAsRead: (
    conversationId: string
  ) => Promise<{ error?: Error } | void>;

  subscribeToMessages: (
    conversationId: string,
    callback: (message: any) => void
  ) => () => void;

  createRoomListing: (
    listingData: any
  ) => Promise<{ data?: any; error?: Error }>;

  getRoomListings: (
    userId?: string
  ) => Promise<{ data?: any[]; error?: Error }>;

  updateRoomListing: (
    listingId: string,
    listingData: any
  ) => Promise<{ error?: Error } | void>;

  deleteRoomListing: (
    listingId: string
  ) => Promise<{ error?: Error } | void>;

  incrementListingViews: (
    listingId: string
  ) => Promise<{ error?: Error } | void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: React.PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [emailConfirmed, setEmailConfirmed] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    const init = async () => {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;

      setSession(data.session);
      setUser(data.session?.user ?? null);
      setEmailConfirmed(!!data.session?.user?.email_confirmed_at);
      setLoading(false);

      if (window.location.pathname === '/auth/callback') {
        window.history.replaceState({}, document.title, '/');
      }
    };

    init();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
        setUser(newSession?.user ?? null);
        setEmailConfirmed(!!newSession?.user?.email_confirmed_at);
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    session,
    loading,
    emailConfirmed,

    async signInWithPassword({ email, password }) {
      if (!supabase) return;
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error };
    },

    async signUpWithPassword({ email, password, data }) {
      if (!supabase) return;
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data },
      });
      if (error) return { error };
    },

    async signInWithGoogle() {
      if (!supabase) return;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) return { error };
    },

    async signInWithGitHub() {
      if (!supabase) return;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'github',
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) return { error };
    },

    async signOut() {
      if (!supabase) return;
      await supabase.auth.signOut();
    },

    async resendConfirmation(email) {
      if (!supabase) return;
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
      });
      if (error) return { error };
    },

    async getProfile() {
      if (!supabase || !user) return { error: new Error('No user') };

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) return { error };
      return { data };
    },

    async updateProfile(profileData) {
      if (!supabase || !user) return { error: new Error('No user') };

      const { error } = await supabase.from('profiles').upsert({
        user_id: user.id,
        email: user.email,
        ...profileData,
        updated_at: new Date().toISOString(),
      });

      if (error) return { error };
    },

    async getUsersByLocation(location) {
      if (!supabase || !user) return { error: new Error('No user') };

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .ilike('location', `%${location}%`)
        .neq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) return { error };
      return { data: data ?? [] };
    },

    async getProfileByUserId(userId) {
      if (!supabase) return { error: new Error('Supabase not ready') };

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error) return { error };
      return { data };
    },

    async createConversation(otherUserId) {
      if (!supabase || !user) return { error: new Error('No user') };

      const [u1, u2] =
        user.id < otherUserId ? [user.id, otherUserId] : [otherUserId, user.id];

      const { data: existing } = await supabase
        .from('conversations')
        .select('*')
        .eq('user1_id', u1)
        .eq('user2_id', u2)
        .maybeSingle();

      if (existing) return { data: existing };

      const { data, error } = await supabase
        .from('conversations')
        .insert({ user1_id: u1, user2_id: u2 })
        .select()
        .single();

      if (error) return { error };
      return { data };
    },

    async getConversations() {
      if (!supabase || !user) return { error: new Error('No user') };

      const { data, error } = await supabase
        .from('conversations')
        .select('*')
        .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
        .order('updated_at', { ascending: false });

      if (error) return { error };
      return { data: data ?? [] };
    },

    async getMessages(conversationId) {
      if (!supabase) return { error: new Error('Supabase not ready') };

      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at');

      if (error) return { error };
      return { data: data ?? [] };
    },

    async sendMessage(conversationId, content) {
      if (!supabase || !user) return { error: new Error('No user') };

      if (!content.trim()) return;

      const { error } = await supabase.from('messages').insert({
        conversation_id: conversationId,
        sender_id: user.id,
        content: content.trim(),
      });

      if (error) return { error };
    },

    async markMessagesAsRead(conversationId) {
      if (!supabase || !user) return { error: new Error('No user') };

      const { error } = await supabase
        .from('messages')
        .update({ is_read: true })
        .eq('conversation_id', conversationId)
        .neq('sender_id', user.id)
        .eq('is_read', false);

      if (error) return { error };
    },

    subscribeToMessages(conversationId, callback) {
      if (!supabase) return () => { };

      const channel = supabase
        .channel(`messages:${conversationId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `conversation_id=eq.${conversationId}`,
          },
          (payload) => callback(payload.new)
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    },

    async createRoomListing(listingData) {
      if (!supabase || !user) return { error: new Error('No user') };

      const { data, error } = await supabase
        .from('room_listings')
        .insert({
          user_id: user.id,
          ...toRoomListingRow(listingData),
        })
        .select()
        .single();

      if (error) return { error };
      return { data };
    },

    async getRoomListings(userId) {
      if (!supabase) return { error: new Error('Supabase not ready') };

      let query = supabase.from('room_listings').select('*');

      query = userId ? query.eq('user_id', userId) : query.eq('is_active', true);

      const { data, error } = await query.order('created_at', {
        ascending: false,
      });

      if (error) return { error };
      return { data: data ?? [] };
    },

    async updateRoomListing(listingId, listingData) {
      if (!supabase || !user) return { error: new Error('No user') };

      const { error } = await supabase
        .from('room_listings')
        .update({
          ...toRoomListingRow(listingData),
          updated_at: new Date().toISOString(),
        })
        .eq('id', listingId)
        .eq('user_id', user.id);

      if (error) return { error };
    },

    async deleteRoomListing(listingId) {
      if (!supabase || !user) return { error: new Error('No user') };

      const { error } = await supabase
        .from('room_listings')
        .delete()
        .eq('id', listingId)
        .eq('user_id', user.id);

      if (error) return { error };
    },

    async incrementListingViews(listingId) {
      if (!supabase) return;

      const { error } = await supabase.rpc('increment_listing_views', {
        listing_id: listingId,
      });

      if (error) return { error };
    },
  }), [user, session, loading, emailConfirmed]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
