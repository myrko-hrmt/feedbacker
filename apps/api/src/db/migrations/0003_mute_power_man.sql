ALTER TABLE "comparison_snapshots" DROP CONSTRAINT "comparison_snapshots_user_id_users_sync_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_cycles" DROP CONSTRAINT "feedback_cycles_created_by_users_sync_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_requests" DROP CONSTRAINT "feedback_requests_reviewee_id_users_sync_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_requests" DROP CONSTRAINT "feedback_requests_reviewer_id_users_sync_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_responses" DROP CONSTRAINT "feedback_responses_reviewer_id_users_sync_id_fk";
--> statement-breakpoint
ALTER TABLE "templates" DROP CONSTRAINT "templates_created_by_users_sync_id_fk";
--> statement-breakpoint
ALTER TABLE "user_profiles" DROP CONSTRAINT "user_profiles_id_users_sync_id_fk";
--> statement-breakpoint
ALTER TABLE "user_profiles" DROP CONSTRAINT IF EXISTS "user_profiles_manager_id_user_profiles_id_fk";
--> statement-breakpoint
ALTER TABLE "user_profiles" DROP CONSTRAINT IF EXISTS "user_profiles_organization_id_organization_id_fk";
--> statement-breakpoint
ALTER TABLE "comparison_snapshots" DROP CONSTRAINT IF EXISTS "comparison_snapshots_organization_id_organization_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_cycles" DROP CONSTRAINT IF EXISTS "feedback_cycles_organization_id_organization_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_cycles" DROP CONSTRAINT IF EXISTS "feedback_cycles_template_id_templates_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_cycles" DROP CONSTRAINT IF EXISTS "feedback_cycles_created_by_user_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_requests" DROP CONSTRAINT IF EXISTS "feedback_requests_organization_id_organization_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_requests" DROP CONSTRAINT IF EXISTS "feedback_requests_cycle_id_feedback_cycles_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_requests" DROP CONSTRAINT IF EXISTS "feedback_requests_reviewee_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_requests" DROP CONSTRAINT IF EXISTS "feedback_requests_reviewer_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_responses" DROP CONSTRAINT IF EXISTS "feedback_responses_organization_id_organization_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_responses" DROP CONSTRAINT IF EXISTS "feedback_responses_request_id_feedback_requests_id_fk";
--> statement-breakpoint
ALTER TABLE "feedback_responses" DROP CONSTRAINT IF EXISTS "feedback_responses_reviewer_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "organization_subscriptions" DROP CONSTRAINT IF EXISTS "organization_subscriptions_organization_id_organization_id_fk";
--> statement-breakpoint
ALTER TABLE "templates" DROP CONSTRAINT IF EXISTS "templates_organization_id_organization_id_fk";
--> statement-breakpoint
ALTER TABLE "templates" DROP CONSTRAINT IF EXISTS "templates_created_by_user_id_fk";
--> statement-breakpoint
ALTER TABLE "organization_invites" DROP CONSTRAINT IF EXISTS "organization_invites_organization_id_organization_id_fk";
--> statement-breakpoint
ALTER TABLE "organization_invites" DROP CONSTRAINT IF EXISTS "organization_invites_created_by_user_id_fk";
--> statement-breakpoint
ALTER TABLE "comparison_snapshots" ALTER COLUMN "organization_id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "comparison_snapshots" ALTER COLUMN "user_id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "feedback_cycles" ALTER COLUMN "organization_id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "feedback_cycles" ALTER COLUMN "created_by" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "feedback_requests" ALTER COLUMN "organization_id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "feedback_requests" ALTER COLUMN "reviewee_id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "feedback_requests" ALTER COLUMN "reviewer_id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "feedback_responses" ALTER COLUMN "organization_id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "feedback_responses" ALTER COLUMN "reviewer_id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "organization_subscriptions" ALTER COLUMN "organization_id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "templates" ALTER COLUMN "organization_id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "templates" ALTER COLUMN "created_by" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "user_profiles" ALTER COLUMN "id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "user_profiles" ALTER COLUMN "organization_id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "user_profiles" ALTER COLUMN "manager_id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "comparison_snapshots" ADD CONSTRAINT "comparison_snapshots_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparison_snapshots" ADD CONSTRAINT "comparison_snapshots_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_cycles" ADD CONSTRAINT "feedback_cycles_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_cycles" ADD CONSTRAINT "feedback_cycles_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_requests" ADD CONSTRAINT "feedback_requests_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_requests" ADD CONSTRAINT "feedback_requests_reviewee_id_user_id_fk" FOREIGN KEY ("reviewee_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_requests" ADD CONSTRAINT "feedback_requests_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_responses" ADD CONSTRAINT "feedback_responses_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_responses" ADD CONSTRAINT "feedback_responses_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_subscriptions" ADD CONSTRAINT "organization_subscriptions_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "templates" ADD CONSTRAINT "templates_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "templates" ADD CONSTRAINT "templates_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_id_user_id_fk" FOREIGN KEY ("id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_manager_id_user_profiles_id_fk" FOREIGN KEY ("manager_id") REFERENCES "public"."user_profiles"("id") ON DELETE no action ON UPDATE no action;