CREATE TABLE "alert_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wallet_address" char(42) NOT NULL,
	"channel" varchar(16) NOT NULL,
	"target_url" text NOT NULL,
	"rule_json" jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "api_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wallet_address" char(42) NOT NULL,
	"key_hash" char(64) NOT NULL,
	"key_prefix" varchar(12) NOT NULL,
	"label" varchar(64) DEFAULT 'Default' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "api_keys_key_hash_unique" UNIQUE("key_hash")
);
--> statement-breakpoint
CREATE TABLE "funding_edges" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"funder_address" char(42) NOT NULL,
	"funded_address" char(42) NOT NULL,
	"asset_symbol" varchar(16) DEFAULT 'HYPE' NOT NULL,
	"amount_usd" numeric(20, 2) NOT NULL,
	"tx_hash" char(66) NOT NULL,
	"block_timestamp" timestamp with time zone NOT NULL,
	CONSTRAINT "funding_edges_tx_hash_unique" UNIQUE("tx_hash")
);
--> statement-breakpoint
CREATE TABLE "indexed_blocks" (
	"block_number" bigint PRIMARY KEY NOT NULL,
	"block_hash" char(66) NOT NULL,
	"parent_hash" char(66) NOT NULL,
	"block_timestamp" timestamp with time zone NOT NULL,
	"indexed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pools" (
	"pool_id" char(66) PRIMARY KEY NOT NULL,
	"token_address" char(42) NOT NULL,
	"quote_address" char(42) NOT NULL,
	"hook_address" char(42) NOT NULL,
	"launchpad_tag" varchar(32) DEFAULT 'unknown' NOT NULL,
	"fee_tier" integer NOT NULL,
	"tick_spacing" integer NOT NULL,
	"init_block" bigint NOT NULL,
	"init_timestamp" timestamp with time zone NOT NULL,
	"init_tx_hash" char(66) NOT NULL,
	"lp_drained" boolean DEFAULT false NOT NULL,
	"lp_drained_at" timestamp with time zone,
	"liquidity_usd" numeric(20, 2) DEFAULT '0' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "swaps" (
	"id" bigserial NOT NULL,
	"tx_hash" char(66) NOT NULL,
	"log_index" integer NOT NULL,
	"block_number" bigint NOT NULL,
	"block_timestamp" timestamp with time zone NOT NULL,
	"pool_id" char(66) NOT NULL,
	"token_address" char(42) NOT NULL,
	"trader_address" char(42) NOT NULL,
	"side" varchar(4) NOT NULL,
	"amount_token" numeric(38, 18) NOT NULL,
	"amount_quote" numeric(38, 18) NOT NULL,
	"amount_usd" numeric(20, 4) NOT NULL,
	"price_usd" numeric(38, 18) NOT NULL,
	"pool_lp_usd" numeric(20, 2) NOT NULL,
	"blocks_since_init" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "swaps_block_timestamp_id_pk" PRIMARY KEY("block_timestamp","id")
);
--> statement-breakpoint
CREATE TABLE "tokens" (
	"address" char(42) PRIMARY KEY NOT NULL,
	"symbol" varchar(32) DEFAULT '' NOT NULL,
	"name" varchar(128) DEFAULT '' NOT NULL,
	"decimals" smallint DEFAULT 18 NOT NULL,
	"total_supply" numeric(78, 0),
	"bytecode_bytes" integer DEFAULT 0 NOT NULL,
	"deployer" char(42),
	"created_block" bigint,
	"created_at" timestamp with time zone,
	"website_url" text,
	"has_live_site" boolean DEFAULT false NOT NULL,
	"socials_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"dex_boosts" integer DEFAULT 0 NOT NULL,
	"is_platform" boolean DEFAULT false NOT NULL,
	"is_clone_flag" boolean DEFAULT false NOT NULL,
	"is_rugged" boolean DEFAULT false NOT NULL,
	"current_price_usd" numeric(38, 18),
	"current_lp_usd" numeric(20, 2),
	"volume_24h_usd" numeric(20, 2),
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"wallet_address" char(42) PRIMARY KEY NOT NULL,
	"kstr_balance" numeric(38, 18) DEFAULT '0' NOT NULL,
	"tier" varchar(16) DEFAULT 'FREE' NOT NULL,
	"tier_checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"telegram_chat_id" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wallet_llm_dossiers" (
	"wallet_address" char(42) PRIMARY KEY NOT NULL,
	"model_used" varchar(64) NOT NULL,
	"style_tag" varchar(48) NOT NULL,
	"summary_ru" text NOT NULL,
	"summary_en" text NOT NULL,
	"strengths" jsonb NOT NULL,
	"mistakes_risks" jsonb NOT NULL,
	"when_to_copy" text NOT NULL,
	"when_not_to_copy" text NOT NULL,
	"metrics_hash" char(64) NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wallet_metrics" (
	"wallet_address" char(42) NOT NULL,
	"window_key" varchar(8) NOT NULL,
	"trades_count" integer DEFAULT 0 NOT NULL,
	"tokens_traded" integer DEFAULT 0 NOT NULL,
	"total_buy_usd" numeric(20, 2) DEFAULT '0' NOT NULL,
	"total_sell_usd" numeric(20, 2) DEFAULT '0' NOT NULL,
	"realized_pnl_usd" numeric(20, 2) DEFAULT '0' NOT NULL,
	"unrealized_pnl_usd" numeric(20, 2) DEFAULT '0' NOT NULL,
	"roi_pct" numeric(12, 2) DEFAULT '0' NOT NULL,
	"winrate_pct" numeric(6, 2) DEFAULT '0' NOT NULL,
	"median_hold_sec" integer DEFAULT 0 NOT NULL,
	"max_drawdown_pct" numeric(6, 2) DEFAULT '0' NOT NULL,
	"copy_pnl_5s_usd" numeric(20, 2) DEFAULT '0' NOT NULL,
	"copy_roi_5s_pct" numeric(12, 2) DEFAULT '0' NOT NULL,
	"copy_pnl_15s_usd" numeric(20, 2) DEFAULT '0' NOT NULL,
	"copy_roi_15s_pct" numeric(12, 2) DEFAULT '0' NOT NULL,
	"copy_pnl_60s_usd" numeric(20, 2) DEFAULT '0' NOT NULL,
	"copy_roi_60s_pct" numeric(12, 2) DEFAULT '0' NOT NULL,
	"copy_winrate_15s_pct" numeric(6, 2) DEFAULT '0' NOT NULL,
	"pct_trades_live_site" numeric(5, 2) DEFAULT '0' NOT NULL,
	"pct_trades_rugged" numeric(5, 2) DEFAULT '0' NOT NULL,
	"avg_entry_lp_usd" numeric(20, 2) DEFAULT '0' NOT NULL,
	"zero_block_buy_ratio" numeric(5, 2) DEFAULT '0' NOT NULL,
	"copyable_alpha_score" smallint DEFAULT 0 NOT NULL,
	"trust_score" smallint DEFAULT 0 NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wallet_metrics_wallet_address_window_key_pk" PRIMARY KEY("wallet_address","window_key")
);
--> statement-breakpoint
CREATE TABLE "wallets" (
	"address" char(42) PRIMARY KEY NOT NULL,
	"first_seen_at" timestamp with time zone NOT NULL,
	"last_active_at" timestamp with time zone NOT NULL,
	"classification" varchar(24) DEFAULT 'UNRANKED' NOT NULL,
	"is_excluded" boolean DEFAULT false NOT NULL,
	"exclude_reasons" text[] DEFAULT '{}'::text[] NOT NULL,
	"parent_wallet" char(42),
	"cluster_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "alert_subscriptions" ADD CONSTRAINT "alert_subscriptions_wallet_address_users_wallet_address_fk" FOREIGN KEY ("wallet_address") REFERENCES "public"."users"("wallet_address") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_wallet_address_users_wallet_address_fk" FOREIGN KEY ("wallet_address") REFERENCES "public"."users"("wallet_address") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pools" ADD CONSTRAINT "pools_token_address_tokens_address_fk" FOREIGN KEY ("token_address") REFERENCES "public"."tokens"("address") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "swaps" ADD CONSTRAINT "swaps_pool_id_pools_pool_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("pool_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wallet_llm_dossiers" ADD CONSTRAINT "wallet_llm_dossiers_wallet_address_wallets_address_fk" FOREIGN KEY ("wallet_address") REFERENCES "public"."wallets"("address") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wallet_metrics" ADD CONSTRAINT "wallet_metrics_wallet_address_wallets_address_fk" FOREIGN KEY ("wallet_address") REFERENCES "public"."wallets"("address") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_funding_funder" ON "funding_edges" USING btree ("funder_address","block_timestamp");--> statement-breakpoint
CREATE INDEX "idx_funding_funded" ON "funding_edges" USING btree ("funded_address");--> statement-breakpoint
CREATE INDEX "idx_pools_token" ON "pools" USING btree ("token_address");--> statement-breakpoint
CREATE INDEX "idx_pools_hook" ON "pools" USING btree ("hook_address");--> statement-breakpoint
CREATE INDEX "idx_pools_init_ts" ON "pools" USING btree ("init_timestamp");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_swaps_ts_tx_log" ON "swaps" USING btree ("block_timestamp","tx_hash","log_index");--> statement-breakpoint
CREATE INDEX "idx_swaps_trader_ts" ON "swaps" USING btree ("trader_address","block_timestamp");--> statement-breakpoint
CREATE INDEX "idx_swaps_token_ts" ON "swaps" USING btree ("token_address","block_timestamp");--> statement-breakpoint
CREATE INDEX "idx_swaps_pool_ts" ON "swaps" USING btree ("pool_id","block_timestamp");--> statement-breakpoint
CREATE INDEX "idx_tokens_symbol" ON "tokens" USING btree ("symbol");--> statement-breakpoint
CREATE INDEX "idx_tokens_deployer" ON "tokens" USING btree ("deployer");--> statement-breakpoint
CREATE INDEX "idx_wm_leaderboard" ON "wallet_metrics" USING btree ("window_key","copyable_alpha_score","copy_pnl_15s_usd");--> statement-breakpoint
CREATE INDEX "idx_wallets_class" ON "wallets" USING btree ("classification");--> statement-breakpoint
CREATE INDEX "idx_wallets_parent" ON "wallets" USING btree ("parent_wallet");