CREATE TABLE "user" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "email" varchar UNIQUE NOT NULL,
  "password_hash" varchar NOT NULL,
  "fullname" varchar NOT NULL,
  "phone" varchar,
  "dob" date,
  "avatar_url" varchar,
  "role" varchar DEFAULT 'USER',  -- USER | ADMIN
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now()
);

CREATE TABLE "movie" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "title" varchar NOT NULL,
  "slug" varchar UNIQUE NOT NULL,        
  "synopsis" text,                         
  "director" varchar,
  "language" varchar,
  "duration" int,                          -- phút
  "release_date" date,
  "age_rating" varchar,                    -- P, PG-13, R, NC-17
  "poster_url" varchar,                    -- THÊM
  "rating" decimal(2,1) DEFAULT 0,         -- THÊM: avg rating
  "status" varchar DEFAULT 'coming_soon',  -- now_showing | coming_soon
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now()
);

CREATE TABLE "genre" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" varchar UNIQUE NOT NULL
);

CREATE TABLE "movie_genre" (
  "movie_id" uuid REFERENCES "movie"("id"),
  "genre_id" uuid REFERENCES "genre"("id"),
  PRIMARY KEY ("movie_id", "genre_id")
);

CREATE TABLE "cast_member" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" varchar NOT NULL,
  "image_url" varchar
);

CREATE TABLE "movie_cast" (
  "movie_id" uuid REFERENCES "movie"("id"),
  "cast_id" uuid REFERENCES "cast_member"("id"),
  "role_name" varchar,
  PRIMARY KEY ("movie_id", "cast_id")
);

CREATE TABLE "cinema" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" varchar NOT NULL,
  "address" varchar NOT NULL,
  "badge" varchar,                         -- IMAX, STANDARD, DOLBY ATMOS
  "created_at" timestamptz DEFAULT now()
);

CREATE TABLE "room" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "cinema_id" uuid REFERENCES "cinema"("id"),
  "name" varchar NOT NULL                  -- Room 1, Room 2...
);

CREATE TABLE "seat_type" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" varchar NOT NULL,                 -- available, vip, sweetbox
  "base_price" decimal NOT NULL
);

CREATE TABLE "seat" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "room_id" uuid REFERENCES "room"("id"),
  "seat_type_id" uuid REFERENCES "seat_type"("id"),
  "row_label" varchar NOT NULL,            -- A, B, C...
  "seat_number" int NOT NULL,
  UNIQUE ("room_id", "row_label", "seat_number")
);

CREATE TABLE "room_seat_config" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "room_id" uuid REFERENCES "room"("id"),
  "row_label" varchar NOT NULL,
  "segment_start" int NOT NULL,
  "segment_end" int NOT NULL,
  "seat_type_id" uuid REFERENCES "seat_type"("id"),
  UNIQUE ("room_id", "row_label", "segment_start")
);

CREATE TABLE "showtime" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "movie_id" uuid REFERENCES "movie"("id"),
  "room_id" uuid REFERENCES "room"("id"),
  "date" date NOT NULL,
  "start_time" time NOT NULL,
  "end_time" time NOT NULL,
  "format" varchar DEFAULT '2D',           -- 2D, IMAX, 4DX
  "created_at" timestamptz DEFAULT now()
);

CREATE TABLE "booking" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid REFERENCES "user"("id"),  -- KHÔNG nullable — phải login
  "showtime_id" uuid REFERENCES "showtime"("id"),
  "status" varchar DEFAULT 'pending',      -- pending | paid | confirmed | used | expired | transferred | cancelled | refunded
  "total_price" decimal NOT NULL,
  "checked_in_at" timestamptz,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now()
);

CREATE TABLE "booking_seat" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "booking_id" uuid REFERENCES "booking"("id") ON DELETE CASCADE,
  "seat_id" uuid REFERENCES "seat"("id"),
  "price" decimal NOT NULL,
  UNIQUE ("booking_id", "seat_id")
);

-- CREATE TABLE "ticket" (
--   "ticket_id" uuid PRIMARY KEY,
--   "booking_id" uuid,
--   "seat_id" uuid,
--   "price" decimal,
--   "qr_code" varchar UNIQUE,
--   "status" varchar,
--   "checked_in_at" datetime,
--   "checked_in_by" int
-- );

CREATE TABLE "combo" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" varchar NOT NULL,
  "description" varchar,
  "price" decimal NOT NULL,
  "image" varchar,
  "tag" varchar,                           -- optional badge
  "created_at" timestamptz DEFAULT now()
);

CREATE TABLE "booking_combo" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "booking_id" uuid REFERENCES "booking"("id") ON DELETE CASCADE,
  "combo_id" uuid REFERENCES "combo"("id"),
  "quantity" int DEFAULT 1,
  UNIQUE ("booking_id", "combo_id")
);

CREATE TABLE "food_item" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" varchar NOT NULL,
  "category" varchar NOT NULL,             -- popcorn, drinks, candy
  "price" decimal NOT NULL,
  "image" varchar,
  "created_at" timestamptz DEFAULT now()
);

CREATE TABLE "booking_food" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "booking_id" uuid REFERENCES "booking"("id") ON DELETE CASCADE,
  "food_item_id" uuid REFERENCES "food_item"("id"),
  "quantity" int DEFAULT 1,
  UNIQUE ("booking_id", "food_item_id")
);

CREATE TABLE "payment" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "booking_id" uuid REFERENCES "booking"("id"),
  "method" varchar NOT NULL,               -- vnpay, momo
  "amount" decimal NOT NULL,
  "status" varchar DEFAULT 'pending',      -- pending | success | failed
  "transaction_ref" varchar UNIQUE,
  "created_at" timestamptz DEFAULT now()
);

CREATE TABLE "ticket_transfer" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "booking_id" uuid REFERENCES "booking"("id"),
  "sender_id" uuid REFERENCES "user"("id"),
  "recipient_id" uuid REFERENCES "user"("id"),
  "transferred_seats" text[],  -- array of seat labels
  "transfer_snacks" boolean DEFAULT false,
  "status" varchar DEFAULT 'pending',  -- pending | success | failed
  "created_at" timestamptz DEFAULT now()
);

CREATE TABLE "refund" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "payment_id" uuid REFERENCES "payment"("id"),
  "amount" decimal NOT NULL,
  "status" varchar DEFAULT 'pending',   -- pending | success | failed
  "created_at" timestamptz DEFAULT now()
);

CREATE TABLE "review" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid REFERENCES "user"("id"),
  "movie_id" uuid REFERENCES "movie"("id"),
  "rating" int NOT NULL,
  "comment" text,
  "created_at" timestamptz DEFAULT now(),
  UNIQUE ("user_id", "movie_id")           -- 1 user chỉ review 1 lần
);

CREATE TABLE "wishlist" (
  "user_id" uuid REFERENCES "user"("id"),
  "movie_id" uuid REFERENCES "movie"("id"),
  PRIMARY KEY ("user_id", "movie_id")
);

CREATE TABLE "notification" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid REFERENCES "user"("id"),
  "meta" varchar,
  "type" varchar NOT NULL,                 -- success, error, warning, info
  "title" varchar NOT NULL,
  "message" text,
  "href" varchar,
  "action_label" varchar,
  "is_read" boolean DEFAULT false,        
  "updated_at" timestamptz DEFAULT now(),
  "created_at" timestamptz DEFAULT now()
);

-- CREATE TABLE "audit_log" (
--   "log_id" uuid PRIMARY KEY,
--   "account_id" uuid,
--   "action_type" varchar,
--   "affected_entity" varchar,
--   "detail" text,
--   "timestamp" datetime
-- );

-- ALTER TABLE "audit_log" ADD FOREIGN KEY ("account_id") REFERENCES "system_account" ("account_id") DEFERRABLE INITIALLY IMMEDIATE;
