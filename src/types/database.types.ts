export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          name: string;
          email: string;
          friend_code: string;
          created_at: string;
        };
        Insert: {
          id: string;
          name: string;
          email: string;
          friend_code?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          email?: string;
          friend_code?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      user_accounts: {
        Row: {
          user_id: string;
          cash_balance: number;
          bank_balance: number;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          cash_balance?: number;
          bank_balance?: number;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          cash_balance?: number;
          bank_balance?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      bank_accounts: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          balance: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          balance?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          balance?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      friendships: {
        Row: {
          id: string;
          user_id: string;
          friend_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          friend_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          friend_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      personal_expenses: {
        Row: {
          id: string;
          user_id: string;
          amount: number;
          category: string;
          account_type: "Cash" | "Bank";
          bank_account_id: string | null;
          description: string | null;
          date: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          amount: number;
          category: string;
          account_type?: "Cash" | "Bank";
          bank_account_id?: string | null;
          description?: string | null;
          date?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          amount?: number;
          category?: string;
          account_type?: "Cash" | "Bank";
          bank_account_id?: string | null;
          description?: string | null;
          date?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      debts: {
        Row: {
          id: string;
          lender_id: string;
          borrower_id: string;
          amount: number;
          status: "Pending" | "Settled";
          description: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          lender_id: string;
          borrower_id: string;
          amount: number;
          status?: "Pending" | "Settled";
          description?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          lender_id?: string;
          borrower_id?: string;
          amount?: number;
          status?: "Pending" | "Settled";
          description?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_friend_by_code: {
        Args: { p_code: string };
        Returns: { id: string; name: string; friend_code: string }[];
      };
      record_expense: {
        Args: {
          p_amount: number;
          p_category: string;
          p_account_type: string;
          p_bank_account_id?: string | null;
          p_description?: string | null;
          p_date?: string;
        };
        Returns: Database["public"]["Tables"]["personal_expenses"]["Row"];
      };
      delete_expense_with_refund: {
        Args: { p_expense_id: string };
        Returns: undefined;
      };
      settle_debt: {
        Args: {
          p_debt_id: string;
          p_account_type: string;
          p_bank_account_id?: string | null;
        };
        Returns: Database["public"]["Tables"]["debts"]["Row"];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
