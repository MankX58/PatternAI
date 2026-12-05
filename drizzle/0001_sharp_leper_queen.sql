CREATE TABLE "sheet_image" (
	"sheet_id" uuid NOT NULL,
	"slot" text NOT NULL,
	"owner_id" text NOT NULL,
	"mime" text NOT NULL,
	"data" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sheet_image_sheet_id_slot_pk" PRIMARY KEY("sheet_id","slot")
);
--> statement-breakpoint
ALTER TABLE "sheet_image" ADD CONSTRAINT "sheet_image_sheet_id_sheet_id_fk" FOREIGN KEY ("sheet_id") REFERENCES "public"."sheet"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sheet_image" ADD CONSTRAINT "sheet_image_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;