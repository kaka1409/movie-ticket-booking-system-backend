--
-- PostgreSQL database dump
--

\restrict AqHAZveMneDFtD6ZkAp3vdW4dvKhqXfUFWQziTkewVy9BcIeiqcNi49IcWsxq8k

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

-- Started on 2026-10-15 15:27:34

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 5 (class 2615 OID 24695)
-- Name: public; Type: SCHEMA; Schema: -; Owner: postgres
--

-- *not* creating schema, since initdb creates it


ALTER SCHEMA public OWNER TO postgres;

--
-- TOC entry 5325 (class 0 OID 0)
-- Dependencies: 5
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: postgres
--

COMMENT ON SCHEMA public IS '';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 219 (class 1259 OID 24696)
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public._prisma_migrations OWNER TO postgres;

--
-- TOC entry 246 (class 1259 OID 25212)
-- Name: age_rating; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.age_rating (
    id uuid NOT NULL,
    name text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    name_vi text
);


ALTER TABLE public.age_rating OWNER TO postgres;

--
-- TOC entry 232 (class 1259 OID 24853)
-- Name: booking; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.booking (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    showtime_id uuid NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    total_price numeric NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    contact_email text,
    contact_name text,
    contact_phone text,
    expires_at timestamp with time zone
);


ALTER TABLE public.booking OWNER TO postgres;

--
-- TOC entry 235 (class 1259 OID 24893)
-- Name: booking_combo; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.booking_combo (
    id uuid NOT NULL,
    booking_id uuid NOT NULL,
    combo_id uuid NOT NULL,
    quantity integer DEFAULT 1 NOT NULL
);


ALTER TABLE public.booking_combo OWNER TO postgres;

--
-- TOC entry 237 (class 1259 OID 24916)
-- Name: booking_food; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.booking_food (
    id uuid NOT NULL,
    booking_id uuid NOT NULL,
    food_item_id uuid NOT NULL,
    quantity integer DEFAULT 1 NOT NULL
);


ALTER TABLE public.booking_food OWNER TO postgres;

--
-- TOC entry 233 (class 1259 OID 24870)
-- Name: booking_seat; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.booking_seat (
    id uuid NOT NULL,
    booking_id uuid NOT NULL,
    seat_id uuid NOT NULL,
    price numeric NOT NULL
);


ALTER TABLE public.booking_seat OWNER TO postgres;

--
-- TOC entry 224 (class 1259 OID 24761)
-- Name: cast_member; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.cast_member (
    id uuid NOT NULL,
    name text NOT NULL,
    image_url text
);


ALTER TABLE public.cast_member OWNER TO postgres;

--
-- TOC entry 226 (class 1259 OID 24779)
-- Name: cinema; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.cinema (
    id uuid NOT NULL,
    name text NOT NULL,
    address text NOT NULL,
    badge text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.cinema OWNER TO postgres;

--
-- TOC entry 234 (class 1259 OID 24881)
-- Name: combo; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.combo (
    id uuid NOT NULL,
    name text NOT NULL,
    description text,
    price numeric NOT NULL,
    image text,
    tag text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    name_vi text,
    description_vi text
);


ALTER TABLE public.combo OWNER TO postgres;

--
-- TOC entry 236 (class 1259 OID 24903)
-- Name: food_item; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.food_item (
    id uuid NOT NULL,
    name text NOT NULL,
    category text NOT NULL,
    price numeric NOT NULL,
    image text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    name_vi text
);


ALTER TABLE public.food_item OWNER TO postgres;

--
-- TOC entry 245 (class 1259 OID 25195)
-- Name: format; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.format (
    id uuid NOT NULL,
    name text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    name_vi text
);


ALTER TABLE public.format OWNER TO postgres;

--
-- TOC entry 222 (class 1259 OID 24745)
-- Name: genre; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.genre (
    id uuid NOT NULL,
    name text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    name_vi text
);


ALTER TABLE public.genre OWNER TO postgres;

--
-- TOC entry 221 (class 1259 OID 24727)
-- Name: movie; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.movie (
    id uuid NOT NULL,
    title text NOT NULL,
    slug text NOT NULL,
    synopsis text,
    director text,
    language text,
    duration integer,
    release_date date,
    age_rating text,
    poster_url text,
    rating numeric(2,1) DEFAULT 0 NOT NULL,
    status text DEFAULT 'coming_soon'::text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    featured_description text,
    featured_from date,
    featured_label text,
    featured_order integer,
    featured_to date,
    is_featured boolean DEFAULT false NOT NULL,
    synopsis_vi text,
    featured_label_vi text,
    featured_description_vi text
);


ALTER TABLE public.movie OWNER TO postgres;

--
-- TOC entry 225 (class 1259 OID 24770)
-- Name: movie_cast; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.movie_cast (
    movie_id uuid NOT NULL,
    cast_id uuid NOT NULL,
    role_name text
);


ALTER TABLE public.movie_cast OWNER TO postgres;

--
-- TOC entry 223 (class 1259 OID 24754)
-- Name: movie_genre; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.movie_genre (
    movie_id uuid NOT NULL,
    genre_id uuid NOT NULL
);


ALTER TABLE public.movie_genre OWNER TO postgres;

--
-- TOC entry 243 (class 1259 OID 24992)
-- Name: notification; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.notification (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    meta text,
    type text NOT NULL,
    title text NOT NULL,
    message text,
    href text,
    action_label text,
    is_read boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.notification OWNER TO postgres;

--
-- TOC entry 238 (class 1259 OID 24926)
-- Name: payment; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.payment (
    id uuid NOT NULL,
    booking_id uuid NOT NULL,
    method text NOT NULL,
    amount numeric NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    transaction_ref text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    reason text,
    kind text DEFAULT 'booking'::text NOT NULL
);


ALTER TABLE public.payment OWNER TO postgres;

--
-- TOC entry 244 (class 1259 OID 25166)
-- Name: refresh_token; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.refresh_token (
    id uuid NOT NULL,
    token text NOT NULL,
    user_id uuid NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.refresh_token OWNER TO postgres;

--
-- TOC entry 240 (class 1259 OID 24958)
-- Name: refund; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.refund (
    id uuid NOT NULL,
    payment_id uuid NOT NULL,
    amount numeric NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    reason text
);


ALTER TABLE public.refund OWNER TO postgres;

--
-- TOC entry 241 (class 1259 OID 24972)
-- Name: review; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.review (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    movie_id uuid NOT NULL,
    rating integer NOT NULL,
    comment text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.review OWNER TO postgres;

--
-- TOC entry 227 (class 1259 OID 24791)
-- Name: room; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.room (
    id uuid NOT NULL,
    cinema_id uuid NOT NULL,
    name text NOT NULL
);


ALTER TABLE public.room OWNER TO postgres;

--
-- TOC entry 230 (class 1259 OID 24823)
-- Name: room_seat_config; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.room_seat_config (
    id uuid NOT NULL,
    room_id uuid NOT NULL,
    row_label text NOT NULL,
    segment_start integer NOT NULL,
    segment_end integer NOT NULL,
    seat_type_id uuid NOT NULL
);


ALTER TABLE public.room_seat_config OWNER TO postgres;

--
-- TOC entry 229 (class 1259 OID 24811)
-- Name: seat; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.seat (
    id uuid NOT NULL,
    room_id uuid NOT NULL,
    seat_type_id uuid NOT NULL,
    row_label text NOT NULL,
    seat_number integer NOT NULL
);


ALTER TABLE public.seat OWNER TO postgres;

--
-- TOC entry 247 (class 1259 OID 26275)
-- Name: seat_reservation; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.seat_reservation (
    id uuid NOT NULL,
    showtime_id uuid NOT NULL,
    seat_id uuid NOT NULL,
    user_id uuid NOT NULL,
    booking_id uuid,
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.seat_reservation OWNER TO postgres;

--
-- TOC entry 228 (class 1259 OID 24801)
-- Name: seat_type; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.seat_type (
    id uuid NOT NULL,
    name text NOT NULL,
    base_price numeric NOT NULL
);


ALTER TABLE public.seat_type OWNER TO postgres;

--
-- TOC entry 231 (class 1259 OID 24836)
-- Name: showtime; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.showtime (
    id uuid NOT NULL,
    movie_id uuid NOT NULL,
    room_id uuid NOT NULL,
    date date NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    format text DEFAULT '2D'::text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.showtime OWNER TO postgres;

--
-- TOC entry 248 (class 1259 OID 28556)
-- Name: ticket; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ticket (
    id uuid NOT NULL,
    booking_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    qr_token text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    issued_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    used_at timestamp with time zone,
    revoked_at timestamp with time zone
);


ALTER TABLE public.ticket OWNER TO postgres;

--
-- TOC entry 239 (class 1259 OID 24941)
-- Name: ticket_transfer; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ticket_transfer (
    id uuid NOT NULL,
    sender_id uuid NOT NULL,
    recipient_id uuid NOT NULL,
    transferred_seats text[],
    transfer_snacks boolean DEFAULT false NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    ticket_id uuid NOT NULL
);


ALTER TABLE public.ticket_transfer OWNER TO postgres;

--
-- TOC entry 220 (class 1259 OID 24710)
-- Name: user; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."user" (
    id uuid NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    fullname text NOT NULL,
    phone text,
    dob date,
    avatar_url text,
    role text DEFAULT 'USER'::text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."user" OWNER TO postgres;

--
-- TOC entry 242 (class 1259 OID 24985)
-- Name: wishlist; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.wishlist (
    user_id uuid NOT NULL,
    movie_id uuid NOT NULL
);


ALTER TABLE public.wishlist OWNER TO postgres;

--
-- TOC entry 5290 (class 0 OID 24696)
-- Dependencies: 219
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
895d8ae6-166c-426d-8892-236e5cd2cc40	9a3e8f7ad56b486e561487a88654dea21e13cee364e7f9d79a45063d65366590	2026-10-05 10:28:40.667696+07	20260904122319_init	\N	\N	2026-10-05 10:28:40.528021+07	1
bc79697c-1241-4a52-b728-4710a22d19ca	7b44c5c1e8f4b7c74d4f1bfab7eb1c53252033c1caaaf4a721e008a54b95c00a	2026-10-05 10:28:40.679788+07	20260912094135_add_refresh_token	\N	\N	2026-10-05 10:28:40.668237+07	1
0300fa9a-3a85-40e4-8fb2-83486ff01c25	afb708f09cab08ae856f231ecb3423846c960043430c8640a0e90e6a78b36fd6	2026-10-05 10:28:40.682588+07	20260922091647_add_featured_movie_fields	\N	\N	2026-10-05 10:28:40.680381+07	1
d4d9ecd9-164a-4a22-94c1-ef5157c30dea	d6efefdf7c02e593f2f1613111bfbd7f217f8083e966386b98eab5bf56dcf1b1	2026-10-05 10:28:40.694505+07	20261002125521_add_movie_catalog_tables	\N	\N	2026-10-05 10:28:40.68303+07	1
2b23ddcc-de7d-4a1e-bf5b-17e21d8c5e41	8a6a6ee50e9bc444a8ec393de9538888012237c3c1803885d1d48603d3393983	2026-10-05 10:28:51.682169+07	20261005032851_booking_flow	\N	\N	2026-10-05 10:28:51.610197+07	1
b3425e04-9f7a-43f2-bc46-e5d11cdf02a6	f1a186eac9483fa82d26d7b0240e340e7670514776376c10dadcf9970a33eb99	2026-10-06 22:30:43.561845+07	20261006153043_add_hot_path_indexes	\N	\N	2026-10-06 22:30:43.499465+07	1
cf61182e-3ac6-4a5a-aa7c-6b53a35f9b3e	985acdcb8457a65f78dbc189ca72329202869e18c3b18f8d3f43439ceee4345f	2026-10-11 22:37:57.600474+07	20261011153757_ticket_module	\N	\N	2026-10-11 22:37:57.440326+07	1
27ddc2b4-6859-40cc-b526-789defa71d47	7d18d602de2b32c721255d1abb45d191ec30ca5d77284459c55593b67af796a4	2026-10-13 15:20:45.273496+07	20261013125059_add_vi_content_columns	\N	\N	2026-10-13 15:20:45.251631+07	1
\.


--
-- TOC entry 5317 (class 0 OID 25212)
-- Dependencies: 246
-- Data for Name: age_rating; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.age_rating (id, name, is_active, sort_order, created_at, updated_at, name_vi) FROM stdin;
56a2aad6-2439-4877-9b84-a0d49ef04a05	P	t	0	2026-10-02 20:13:08.389941+07	2026-10-02 20:13:08.389941+07	\N
f8793254-e63d-4729-87fc-d312fcdd26f1	PG-13	t	1	2026-10-02 20:13:08.389941+07	2026-10-02 20:13:08.389941+07	\N
5d8baacf-aa68-4db3-9bcd-ae733d2088d3	R	t	2	2026-10-02 20:13:08.389941+07	2026-10-02 20:13:08.389941+07	\N
ea9604e9-3ef2-4ec1-a5c2-f1cab7332459	NC-17	t	3	2026-10-02 20:13:08.389941+07	2026-10-02 20:13:08.389941+07	\N
\.


--
-- TOC entry 5303 (class 0 OID 24853)
-- Dependencies: 232
-- Data for Name: booking; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.booking (id, user_id, showtime_id, status, total_price, created_at, updated_at, contact_email, contact_name, contact_phone, expires_at) FROM stdin;
efa6d701-9266-4184-8d46-8188dfb57843	14afecd0-904e-4d94-a452-228dcee00871	278232aa-b6b7-4633-8bf7-30d804cc36f9	paid	1410000	2026-10-05 04:46:50.773+07	2026-10-05 04:46:50.773+07	smoke.a@example.com	Alex Rivers	0901234567	2026-10-05 04:56:50.75+07
35ed2a4c-3cb0-4cc5-a504-8af31a559f5d	0532e415-d82b-4cc9-9575-3164a62b9134	d5db181f-caf7-40a0-80ba-cfbce8eaa17d	expired	270000	2026-10-06 15:30:05.496+07	2026-10-06 15:30:05.496+07	asd@gmail.com	phan hoang quoc khanh	+840777140905	2026-10-06 15:40:05.475+07
36ea06be-5a89-493a-ae62-667172e837de	0532e415-d82b-4cc9-9575-3164a62b9134	d5db181f-caf7-40a0-80ba-cfbce8eaa17d	expired	270000	2026-10-06 15:30:26.048+07	2026-10-06 15:30:26.048+07	asd@gmail.com	phan hoang quoc khanh	+840777140905	2026-10-06 15:40:26.018+07
de7cf197-b662-4aa5-9a31-79b28a8d2d76	0532e415-d82b-4cc9-9575-3164a62b9134	d5db181f-caf7-40a0-80ba-cfbce8eaa17d	expired	270000	2026-10-06 15:30:32.041+07	2026-10-06 15:30:32.041+07	asd@gmail.com	phan hoang quoc khanh	+840777140905	2026-10-06 15:40:32.014+07
14c7d178-e33e-4c68-8e4b-44c9a2ca9937	0532e415-d82b-4cc9-9575-3164a62b9134	d5db181f-caf7-40a0-80ba-cfbce8eaa17d	expired	270000	2026-10-06 15:30:36.406+07	2026-10-06 15:30:36.406+07	asd@gmail.com	phan hoang quoc khanh	+840777140905	2026-10-06 15:40:36.389+07
2a2aa889-7c90-46a1-b35c-2f31891139d2	0532e415-d82b-4cc9-9575-3164a62b9134	d5db181f-caf7-40a0-80ba-cfbce8eaa17d	expired	270000	2026-10-06 15:30:41.815+07	2026-10-06 15:30:41.815+07	asd@gmail.com	phan hoang quoc khanh	+840777140905	2026-10-06 15:40:41.806+07
034e6976-6768-4520-927a-9330e3be5eac	0532e415-d82b-4cc9-9575-3164a62b9134	d5db181f-caf7-40a0-80ba-cfbce8eaa17d	expired	270000	2026-10-06 15:30:47.53+07	2026-10-06 15:30:47.53+07	asd@gmail.com	phan hoang quoc khanh	+840777140905	2026-10-06 15:40:47.495+07
4109d63d-9fa4-4b79-9b13-10b6859c9fb3	0532e415-d82b-4cc9-9575-3164a62b9134	e8c41ff8-6f14-451c-8188-a155b3dbd655	paid	2260000	2026-10-07 10:10:00.906+07	2026-10-07 10:10:00.906+07	asd@gmail.com	phan hoang quoc khanh	+8407771455	2026-10-07 10:20:00.884+07
34812667-bf4a-476d-906f-12e7a43ca72d	0532e415-d82b-4cc9-9575-3164a62b9134	f8c13936-c699-48f6-baca-649ef020ace6	expired	740000	2026-10-07 15:14:54.865+07	2026-10-07 15:14:54.865+07	asd@gmail.com	phan hoang quoc khanh	+840777140905	2026-10-07 15:24:54.844+07
71380e1f-5bf7-4887-ada1-0e8c52201af7	0532e415-d82b-4cc9-9575-3164a62b9134	f8c13936-c699-48f6-baca-649ef020ace6	expired	740000	2026-10-07 15:15:03.317+07	2026-10-07 15:15:03.317+07	asd@gmail.com	phan hoang quoc khanh	+840777140905	2026-10-07 15:25:03.296+07
67c01eb6-cf02-4416-bc6e-858ab8f4b74c	0532e415-d82b-4cc9-9575-3164a62b9134	f8c13936-c699-48f6-baca-649ef020ace6	paid	740000	2026-10-07 15:15:06.473+07	2026-10-07 15:15:06.473+07	asd@gmail.com	phan hoang quoc khanh	+840777140905	2026-10-07 15:25:06.458+07
bdfd1ff5-2859-4958-b531-feeab1782da1	0532e415-d82b-4cc9-9575-3164a62b9134	546976a3-2dee-438b-bc78-1dd0f3a04270	paid	410000	2026-10-09 04:16:03.814+07	2026-10-09 04:16:03.814+07	asd@gmail.com	phan hoang quoc khanh	+84123818912	2026-10-09 04:26:03.791+07
0a20de20-35d5-49c4-9c35-62e8d30fbc10	0532e415-d82b-4cc9-9575-3164a62b9134	6af7f3df-e9a9-4a1c-9d27-a13dde5b79fa	paid	720000	2026-10-10 09:44:10.45+07	2026-10-10 09:44:10.45+07	asd@gmail.com	phan hoang quoc khanh	+840123456789	2026-10-10 09:54:10.42+07
bcc5e766-17d6-400c-92ef-ae89595a60f9	0532e415-d82b-4cc9-9575-3164a62b9134	302553c2-6037-4d4d-8b5d-080ea2e1e8aa	expired	580000	2026-10-11 05:57:18.618+07	2026-10-11 05:57:18.618+07	asd@gmail.com	phan hoang quoc khanh	+840777140905	2026-10-11 06:07:18.6+07
20417732-6b91-40c5-abf7-da14d6b076fc	0532e415-d82b-4cc9-9575-3164a62b9134	5b922fdf-a648-4ec0-a2a4-2e805af9a641	paid	400000	2026-10-12 03:37:05.831+07	2026-10-12 03:37:05.831+07	asd@gmail.com	phan hoang quoc khanh	+84077714095	2026-10-12 03:47:05.816+07
9dd88a8a-cfd0-49c1-9f82-887412f1479d	0532e415-d82b-4cc9-9575-3164a62b9134	5b922fdf-a648-4ec0-a2a4-2e805af9a641	paid	190000	2026-10-12 04:07:53.96+07	2026-10-12 04:07:53.96+07	asd@gmail.com	phan hoang quoc khanh	+840123123	2026-10-12 04:17:53.947+07
ef361004-64ac-4850-a977-bb40e07667c4	0532e415-d82b-4cc9-9575-3164a62b9134	95930f85-8b51-47d8-80b2-27258f51a05b	paid	320000	2026-10-12 04:25:16.89+07	2026-10-12 04:25:16.89+07	asd@gmail.com	phan hoang quoc khanh	+840777140905	2026-10-12 04:35:16.88+07
69f7ea6c-b093-47e6-b630-ba7acd1c7073	0532e415-d82b-4cc9-9575-3164a62b9134	5b922fdf-a648-4ec0-a2a4-2e805af9a641	expired	460000	2026-10-12 04:40:29.002+07	2026-10-12 04:40:29.002+07	asd@gmail.com	phan hoang quoc khanh	+840777140905	2026-10-12 04:50:28.984+07
8e6d5708-333f-4571-9ab3-e9f7f07f1af0	0532e415-d82b-4cc9-9575-3164a62b9134	5b922fdf-a648-4ec0-a2a4-2e805af9a641	paid	460000	2026-10-12 04:40:39.309+07	2026-10-12 04:40:39.309+07	asd@gmail.com	phan hoang quoc khanh	+840777140905	2026-10-12 04:50:39.283+07
\.


--
-- TOC entry 5306 (class 0 OID 24893)
-- Dependencies: 235
-- Data for Name: booking_combo; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.booking_combo (id, booking_id, combo_id, quantity) FROM stdin;
d17a944c-d06f-4255-8ef4-bf10cbae4774	efa6d701-9266-4184-8d46-8188dfb57843	dbd5af08-23be-49bc-afcf-ade076a88008	1
ab3bcc55-3f48-4a22-9fd9-8fe7972f9d8f	35ed2a4c-3cb0-4cc5-a504-8af31a559f5d	dbd5af08-23be-49bc-afcf-ade076a88008	1
385207d9-9507-491c-8564-3c6bcc7d27eb	36ea06be-5a89-493a-ae62-667172e837de	dbd5af08-23be-49bc-afcf-ade076a88008	1
030ae5e2-b67f-4033-94bb-e44306a5b7af	de7cf197-b662-4aa5-9a31-79b28a8d2d76	dbd5af08-23be-49bc-afcf-ade076a88008	1
cbb07a07-b434-4f9a-8073-1dbf04b6459f	14c7d178-e33e-4c68-8e4b-44c9a2ca9937	dbd5af08-23be-49bc-afcf-ade076a88008	1
b79443d5-573e-4845-8ebe-922973e36027	2a2aa889-7c90-46a1-b35c-2f31891139d2	dbd5af08-23be-49bc-afcf-ade076a88008	1
50525fd1-25eb-4258-b38b-c7ab7dba4df8	034e6976-6768-4520-927a-9330e3be5eac	dbd5af08-23be-49bc-afcf-ade076a88008	1
4bc1354d-11fd-4304-a7c2-8390fc53636c	4109d63d-9fa4-4b79-9b13-10b6859c9fb3	dbd5af08-23be-49bc-afcf-ade076a88008	10
27ed8f10-bd25-4b48-9518-24c9a5c9321e	34812667-bf4a-476d-906f-12e7a43ca72d	dbd5af08-23be-49bc-afcf-ade076a88008	1
e887176e-3c08-405a-9a07-27244683e33d	71380e1f-5bf7-4887-ada1-0e8c52201af7	dbd5af08-23be-49bc-afcf-ade076a88008	1
ba3e42f6-4ef1-4fe3-838c-bf82f6b49b49	67c01eb6-cf02-4416-bc6e-858ab8f4b74c	dbd5af08-23be-49bc-afcf-ade076a88008	1
f828b890-c395-4487-a658-75622561b959	bdfd1ff5-2859-4958-b531-feeab1782da1	af4e2c9a-0dec-4093-b8b8-2bd4b9acd470	1
8e2bb9b6-2586-46e9-999b-bdc83b0f2c92	bcc5e766-17d6-400c-92ef-ae89595a60f9	640b5a96-c825-4c99-ac7f-f7c72fa914b3	1
d443379d-e61f-4d99-a509-a14ed32ce6d5	20417732-6b91-40c5-abf7-da14d6b076fc	640b5a96-c825-4c99-ac7f-f7c72fa914b3	1
0fe275d6-34b7-42af-a571-64286de8ccad	ef361004-64ac-4850-a977-bb40e07667c4	dbd5af08-23be-49bc-afcf-ade076a88008	1
d4b902c1-ca8a-4547-8a6a-947f958c0495	69f7ea6c-b093-47e6-b630-ba7acd1c7073	af4e2c9a-0dec-4093-b8b8-2bd4b9acd470	1
6dde6612-1204-4fae-b580-2db43fb3cca5	8e6d5708-333f-4571-9ab3-e9f7f07f1af0	af4e2c9a-0dec-4093-b8b8-2bd4b9acd470	1
\.


--
-- TOC entry 5308 (class 0 OID 24916)
-- Dependencies: 237
-- Data for Name: booking_food; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.booking_food (id, booking_id, food_item_id, quantity) FROM stdin;
738dbb26-bb9f-4da7-84ed-56c7620c52b7	efa6d701-9266-4184-8d46-8188dfb57843	999f7d3a-a951-4b2b-85e7-c760f93fecd9	2
a55e8ab0-a1b4-4a69-9f87-f23ef33c3475	9dd88a8a-cfd0-49c1-9f82-887412f1479d	fb5357a1-2a24-4670-8676-a4fcdda6ffb1	1
\.


--
-- TOC entry 5304 (class 0 OID 24870)
-- Dependencies: 233
-- Data for Name: booking_seat; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.booking_seat (id, booking_id, seat_id, price) FROM stdin;
f84524de-7c68-49ca-b50c-7341d42afea2	efa6d701-9266-4184-8d46-8188dfb57843	2e6d9147-7eba-4085-8efa-dd63b491d04f	280000
2878ae53-3680-4f12-89e9-15b66217d057	efa6d701-9266-4184-8d46-8188dfb57843	b0e35393-117c-42ad-aea8-787524aaeb8b	280000
95489606-7f3e-4d11-8529-dfc5509e8f7c	efa6d701-9266-4184-8d46-8188dfb57843	1ae91091-f6c9-4acf-bb6b-731320e8c546	280000
0ed7be33-ff7b-4836-b185-14eb95fa3630	efa6d701-9266-4184-8d46-8188dfb57843	f07d7aa3-e5ad-4043-9f8a-9e0ccef440c5	280000
0e3523ee-95cf-4529-86c2-79aab29c06e9	35ed2a4c-3cb0-4cc5-a504-8af31a559f5d	cb1cbf27-3e9c-4530-bb83-10422725c351	90000
bb71a04f-6aad-4021-bc76-98f8e1d1bfbd	36ea06be-5a89-493a-ae62-667172e837de	cb1cbf27-3e9c-4530-bb83-10422725c351	90000
4a58f9d4-1992-4836-b8c4-a3e35a93faba	de7cf197-b662-4aa5-9a31-79b28a8d2d76	cb1cbf27-3e9c-4530-bb83-10422725c351	90000
4b94f4ea-fde0-4519-98ae-a1034464ac7d	14c7d178-e33e-4c68-8e4b-44c9a2ca9937	cb1cbf27-3e9c-4530-bb83-10422725c351	90000
b05b8c6c-6c01-4a68-97dd-323d648a8ecf	2a2aa889-7c90-46a1-b35c-2f31891139d2	cb1cbf27-3e9c-4530-bb83-10422725c351	90000
5047953a-9fa7-4bd5-96aa-2646f5341710	034e6976-6768-4520-927a-9330e3be5eac	cb1cbf27-3e9c-4530-bb83-10422725c351	90000
58adff25-6cf6-42a9-aa53-434cd1e88b57	4109d63d-9fa4-4b79-9b13-10b6859c9fb3	078c1c05-36a9-48cf-96cd-7bab7e0d6e03	90000
ad6fa6ae-c696-4f03-8185-e6848ab42d77	4109d63d-9fa4-4b79-9b13-10b6859c9fb3	a48858dc-0c85-49b1-a491-34ef2a4d3986	90000
c706b35e-7473-4e1f-9703-90ee8fbe8bea	4109d63d-9fa4-4b79-9b13-10b6859c9fb3	790f8993-7733-4a80-82d6-ee0f1c12346f	140000
5030faa0-d99b-47b8-99d5-ac3d23a462bf	4109d63d-9fa4-4b79-9b13-10b6859c9fb3	88b4a238-d167-4c04-b865-48d331065342	140000
2cdec2d0-9887-446d-bc60-15fdb1edffc3	34812667-bf4a-476d-906f-12e7a43ca72d	1c917e57-b070-4a4c-8b97-6c60b07bea12	140000
517a4cce-78fa-40ac-b87a-2620d88af69a	34812667-bf4a-476d-906f-12e7a43ca72d	ef3b5f2c-c407-40c1-9048-2d0d60327857	140000
eb6a968e-cce1-484b-9582-50b3fa5e9edc	34812667-bf4a-476d-906f-12e7a43ca72d	d924112d-e190-4f0c-af2d-949f596f2ee7	140000
fc3ce78b-b50a-422f-9b3c-a9e3ebb27a9a	34812667-bf4a-476d-906f-12e7a43ca72d	996e5930-36c6-4d76-890d-26e08419e35f	140000
6f2f8647-366d-40d4-9c20-389f5b47e5c2	71380e1f-5bf7-4887-ada1-0e8c52201af7	1c917e57-b070-4a4c-8b97-6c60b07bea12	140000
120c8b9d-84e2-40e0-a1a3-1da6c132a20e	71380e1f-5bf7-4887-ada1-0e8c52201af7	ef3b5f2c-c407-40c1-9048-2d0d60327857	140000
93fb18ca-9b10-4092-8714-db283e1e16b9	71380e1f-5bf7-4887-ada1-0e8c52201af7	d924112d-e190-4f0c-af2d-949f596f2ee7	140000
b87411d1-7576-41d6-845c-b99c716f50f1	71380e1f-5bf7-4887-ada1-0e8c52201af7	996e5930-36c6-4d76-890d-26e08419e35f	140000
edc9ffa3-f870-4d0a-806f-08efe7029777	67c01eb6-cf02-4416-bc6e-858ab8f4b74c	1c917e57-b070-4a4c-8b97-6c60b07bea12	140000
a2328561-7c82-45fb-932a-d96596f4d13b	67c01eb6-cf02-4416-bc6e-858ab8f4b74c	ef3b5f2c-c407-40c1-9048-2d0d60327857	140000
6ddb98f8-4509-46a3-9f1d-e5856d67971d	67c01eb6-cf02-4416-bc6e-858ab8f4b74c	d924112d-e190-4f0c-af2d-949f596f2ee7	140000
13e08d13-e574-411d-8bfc-b7da6c26d939	67c01eb6-cf02-4416-bc6e-858ab8f4b74c	996e5930-36c6-4d76-890d-26e08419e35f	140000
0e498d99-02bd-4fef-91d8-1afb8945828e	bdfd1ff5-2859-4958-b531-feeab1782da1	526a12a2-b7fd-4135-9fa1-30d40f74acc4	90000
46b48401-546e-4173-a400-a77ffcbe796c	0a20de20-35d5-49c4-9c35-62e8d30fbc10	2d4d9a69-0fb2-4211-9ef3-df41500a105a	90000
84a2160b-9816-4e8d-9a5b-09a0b1534c1e	0a20de20-35d5-49c4-9c35-62e8d30fbc10	3d746b07-b026-4254-ae60-8f7d56e3acb9	90000
9c7070ef-b2fc-4cdb-b9f7-3773fd71f37d	0a20de20-35d5-49c4-9c35-62e8d30fbc10	69e80495-4aba-40b7-ab83-5aa48578438c	90000
7788c6b6-61a9-42d8-8f90-ba4dd3345a49	0a20de20-35d5-49c4-9c35-62e8d30fbc10	c97d2c9f-31e4-432f-bc89-392b4bc41e08	90000
92060818-127c-4323-b2a6-40a573f95395	0a20de20-35d5-49c4-9c35-62e8d30fbc10	1c50832b-1f25-4b07-80ec-08f7ca5140d5	90000
b364b0f2-501d-413f-9432-a34b44539763	0a20de20-35d5-49c4-9c35-62e8d30fbc10	fc727ac8-45b2-4bdb-970c-ab43411d9999	90000
d739be7f-8250-480d-8c30-4ba762c9f43a	0a20de20-35d5-49c4-9c35-62e8d30fbc10	44ff9f14-2c53-4974-9e80-ed4d891d81a4	90000
013ec577-09bd-4477-a8b1-cb3cb594dd82	0a20de20-35d5-49c4-9c35-62e8d30fbc10	4b9b4a57-7063-4d87-98bc-61417a6be438	90000
3d37ac14-60a1-4616-8a64-535d53b663ab	bcc5e766-17d6-400c-92ef-ae89595a60f9	ce68dab3-83fb-4354-a345-11f2bba74412	90000
53083864-76f9-46ce-b016-7399595d713c	bcc5e766-17d6-400c-92ef-ae89595a60f9	f9dfbb82-0550-43c5-a5db-e26f1c3a0fdb	90000
02b0692b-491a-4156-aa31-adf9c3ce1b96	bcc5e766-17d6-400c-92ef-ae89595a60f9	0c0b3166-6590-48a3-97eb-fe7e1e5736dc	140000
ff175899-e066-4137-b3d6-7b4ed4407023	bcc5e766-17d6-400c-92ef-ae89595a60f9	4c5dc690-cab5-453b-a876-48a881deee1f	140000
3e687abe-a229-4c91-9f9c-062eb27ea59d	20417732-6b91-40c5-abf7-da14d6b076fc	16ca9f4f-4a8a-4a75-884f-152a2bc6aa23	140000
fc9f2390-8540-4438-b2d1-fa5d4d3dd639	20417732-6b91-40c5-abf7-da14d6b076fc	fc8e64dd-0a6c-4d03-9735-7b609bafbd5a	140000
2208c81a-cf8e-4dbd-81a2-292c5109e435	9dd88a8a-cfd0-49c1-9f82-887412f1479d	c95c8848-e995-4605-bd24-b1adaf82336e	140000
f2192c2b-aaf8-42d7-af3c-bb3ce6df9fc9	ef361004-64ac-4850-a977-bb40e07667c4	30e66d50-f8a7-4bcb-b6df-c50ebd0a47e2	140000
391734ad-37df-414a-bf9c-e11802e6de0b	69f7ea6c-b093-47e6-b630-ba7acd1c7073	02fe37ad-d633-47bc-b000-27ef52323445	140000
af0bb144-3dd2-44ac-b921-ea7647c3914f	8e6d5708-333f-4571-9ab3-e9f7f07f1af0	02fe37ad-d633-47bc-b000-27ef52323445	140000
\.


--
-- TOC entry 5295 (class 0 OID 24761)
-- Dependencies: 224
-- Data for Name: cast_member; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.cast_member (id, name, image_url) FROM stdin;
1be24194-1836-4dd5-a246-a2fe4325d11b	Matthew McConaughey	https://i.pravatar.cc/150?u=mcconaughey
90e3b069-ec76-4886-b933-d66df445ec7f	Anne Hathaway	https://i.pravatar.cc/150?u=hathaway
63d12550-562d-4ede-92a7-e6f572096227	Robert Downey Jr.	https://i.pravatar.cc/150?u=rdj
bc82c622-e9e1-4345-aa82-465f5c98c244	Chris Evans	https://i.pravatar.cc/150?u=evans
d9a23db2-6bf1-42ea-baef-6100340690c0	Scarlett Johansson	https://i.pravatar.cc/150?u=johansson
32cc6925-eaef-4fa6-b0bb-c1917b85e8f9	Joaquin Phoenix	https://i.pravatar.cc/150?u=phoenix
085b09d9-1dd7-48d5-b311-3fd8972d27c7	Leonardo DiCaprio	https://i.pravatar.cc/150?u=dicaprio
0bb7b79b-9c65-4d2b-a20e-91059490e7d2	Cillian Murphy	https://i.pravatar.cc/150?u=murphy
26b43961-cd94-41ac-a338-43a8034a0639	Christian Bale	https://i.pravatar.cc/150?u=bale
f4f377a8-7bdc-4780-a03e-d8e1c9ed49a0	Heath Ledger	https://i.pravatar.cc/150?u=ledger
b41da9d1-defa-4cf5-a91a-57dcfb872842	Emily Blunt	https://i.pravatar.cc/150?u=blunt
e0bc9c75-fb48-4350-b733-40b75c156498	Tom Holland	https://i.pravatar.cc/150?u=holland
616a228b-52e8-488d-9722-f7685e8a1e7d	Kristen Wiig	https://i.pravatar.cc/300?img=25
b925c839-c7bd-454a-ab21-441488229660	Rufus Sewell	https://i.pravatar.cc/300?img=14
80b80c53-4846-4ef1-86df-8d9768a1220e	Chris Pine	https://i.pravatar.cc/300?img=51
a4fd42c2-5dbd-4802-a29f-48a0bb123ffe	Brec Bassinger	https://i.pravatar.cc/300?img=47
b8e6d203-29ab-4d9f-91ab-f0adeea6d735	Pedro Pascal	https://upload.wikimedia.org/wikipedia/commons/3/33/Pedro_Pascal_by_Gage_Skidmore_2.jpg
ecff1387-f212-44de-8c7a-0ca2f2003f48	Sam Worthington	https://upload.wikimedia.org/wikipedia/commons/f/f1/Sam_Worthington%2C_Jennifer_Hawkins_%288491455629%29.jpg
bf1751c1-b189-420f-bf6a-89b95302c34c	Tony Todd	https://i.pravatar.cc/300?img=59
c89b7166-c533-4574-998a-b85612d66de9	Kate Winslet	https://upload.wikimedia.org/wikipedia/commons/thumb/5/5c/Kate_Winslet_at_the_2006_Toronto_International_Film_Festival.jpg/300px-Kate_Winslet_at_the_2006_Toronto_International_Film_Festival.jpg
b6471867-a2d7-476f-8644-ca65c128b0d2	Dwayne Johnson	https://upload.wikimedia.org/wikipedia/commons/7/7e/Dwayne_The_Rock_Johnson_2009_portrait.jpg
7a863b3f-a6d8-42ae-81a8-5a6414e8b913	Frank Grillo	https://i.pravatar.cc/300?img=11
e7f89561-8b6f-4184-aa73-19991b20a9df	Sergio Peris-Mencheta	https://i.pravatar.cc/300?img=12
1c264994-9a55-45a5-9311-e9ab7fd99981	Ian McShane	https://i.pravatar.cc/300?img=60
8d8bc59a-bf4d-4f59-9f1b-ff28a0e4009f	Awkwafina	https://upload.wikimedia.org/wikipedia/commons/b/b3/Awkwafina.png
3663e354-aa7a-4317-8609-2cc01512a70a	Maggie Q	https://i.pravatar.cc/300?img=5
e8a1d5cd-d1cf-4ae1-9563-c3622b880ea3	Simu Liu	https://upload.wikimedia.org/wikipedia/commons/b/bf/Simu_Liu_by_Gage_Skidmore.jpg
e652ebc6-c2d4-416c-a040-741210dc8c44	Gal Gadot	https://upload.wikimedia.org/wikipedia/commons/f/f2/Gal_Gadot_by_Gage_Skidmore_2.jpg
5f016959-03be-4241-87e8-359610c414a3	Tony Leung	https://i.pravatar.cc/300?img=68
fd2a2f41-4a5b-40eb-89ab-34ee726d7916	Vanessa Kirby	https://i.pravatar.cc/150?u=kirby
b87b6443-7de0-4a6d-a12d-1b35bff81239	Zoe Saldana	https://i.pravatar.cc/150?u=saldana
266ff85f-757c-45fb-b226-3da03e12d64f	Florence Pugh	https://i.pravatar.cc/150?u=pugh
a8fe797a-980b-4478-a91a-bd9fcb83af5b	Zendaya	https://i.pravatar.cc/150?u=zendaya
7e38c532-e830-4c02-a9d7-0529f8a8218e	Auli'i Cravalho	https://i.pravatar.cc/150?u=cravalho
a1c8fe08-d4a2-459d-8d9d-4161808d5660	Anya Taylor-Joy	https://i.pravatar.cc/150?u=taylorjoy
48e9b907-ab13-4b4c-852c-b2e42f77b118	Ariana Grande	https://i.pravatar.cc/150?u=grande
0c844c1c-ccd8-48af-95dc-fb86592e9e40	Cynthia Erivo	https://i.pravatar.cc/150?u=erivo
f2eac47f-08cb-4a2a-a514-9c74082ceb12	Rebecca Hall	https://i.pravatar.cc/150?u=hall
031da53e-b683-4c0e-bd34-f63f5065bbd3	Zoë Kravitz	https://i.pravatar.cc/150?u=kravitz
17c688da-bd1f-45ed-96b3-f8cbacfa8930	Austin Butler	https://i.pravatar.cc/150?u=butler
e1f4b3a9-332d-4cba-b7e1-3c602b8a3b20	Anna Sawai	https://i.pravatar.cc/150?u=sawai
6bfe47fe-845d-48c3-87c4-516176f89ebe	Ryan Reynolds	https://i.pravatar.cc/150?u=reynolds
d45e02bf-cc5d-4323-a8da-f2f7a4c9e199	Jonathan Bailey	https://i.pravatar.cc/150?u=bailey
5cfef9a5-eee4-4a37-9931-dfa9c85ed415	Lily-Rose Depp	https://i.pravatar.cc/150?u=depp
9d366c23-38a9-49d8-a6f0-b489cbe428f6	Nicholas Hoult	https://i.pravatar.cc/150?u=hoult
a0c85ad7-4bf8-4352-8d83-66cc37f692e9	Jason Bateman	https://i.pravatar.cc/150?u=bateman
ef560620-2af0-4371-b337-9ca49cb45c0a	Michael B. Jordan	https://i.pravatar.cc/150?u=jordan
1681cb29-1cef-4bee-94b0-8c64c1158363	Matthew Lillard	https://i.pravatar.cc/150?u=lillard
cda651d0-7f01-40fb-a456-3d43f0562bbb	Damson Idris	https://i.pravatar.cc/150?u=idris
f8deffc2-9270-4b9f-ad30-759dc4bc72d0	Timothée Chalamet	https://i.pravatar.cc/150?u=chalamet
87d0d45b-65f7-4ff1-a278-6715d6a5ffba	Shameik Moore	https://i.pravatar.cc/150?u=moore
2fb19cb2-2cf6-483a-9998-704bc3439480	Elle Fanning	https://i.pravatar.cc/150?u=fanning
0a3457a8-e9bf-441f-8647-30a4f0f870c9	Amy Poehler	https://i.pravatar.cc/150?u=poehler
62257225-7ae0-4c63-a564-565ebe156d45	Jack Black	https://i.pravatar.cc/150?u=jackblack
bab35b6c-6dfb-419c-a8a9-46d3076d7f1b	Brad Pitt	https://i.pravatar.cc/150?u=pitt
fe3ab3aa-c515-4590-bec3-252e83b825e0	Ginnifer Goodwin	https://i.pravatar.cc/150?u=goodwin
b5098025-67ed-4695-841d-90a309acf5e3	Rachel Zegler	https://i.pravatar.cc/150?u=zegler
be929ac2-5e57-4c89-acae-8fd4bb9f33d0	Stephen Lang	https://i.pravatar.cc/150?u=lang
7790a29c-a22d-4958-9020-73e0ae4c1567	Lewis Tan	https://i.pravatar.cc/150?u=lewistan
7b696002-43f5-4ddb-834d-27f8593059f5	Jason Momoa	https://i.pravatar.cc/150?u=momoa
9b6576af-0d6d-4546-bc84-b2233b3a3113	Rebecca Ferguson	https://i.pravatar.cc/150?u=ferguson
85747292-9e82-435c-980c-f71e2cc2967a	Brian Tyree Henry	https://i.pravatar.cc/150?u=henry
510ec20d-7bd2-4cac-a50a-47e667dbbcc5	Tom Blyth	https://i.pravatar.cc/150?u=blyth
b072c11e-2aef-4784-9c8f-07d52107b3df	Karl Urban	https://i.pravatar.cc/150?u=urban
eec25310-6ac4-45bb-ac3b-50dede41d8c2	Hugh Jackman	https://i.pravatar.cc/150?u=jackman
e76e7205-64a8-4026-89c6-9d19f6b1db2a	Maya Hawke	https://i.pravatar.cc/150?u=hawke
44988cd2-02dc-4b1e-b8e0-543ab4514a2a	Jacob Elordi	https://i.pravatar.cc/150?u=elordi
23070977-651e-460a-b1b5-29d3516f0ddf	Hailee Steinfeld	https://i.pravatar.cc/150?u=steinfeld
3c2d80c4-441a-4ea5-84c1-fa11ab13d818	Bill Skarsgård	https://i.pravatar.cc/150?u=skarsgard
fbe47b31-4894-47cc-94b9-2f2245a6435d	Maia Kealoha	https://i.pravatar.cc/150?u=kealoha
73781f24-7ab1-4974-8675-3fa8e9af571e	Zach Galifianakis	https://i.pravatar.cc/150?u=galifianakis
f1f41ea7-3e7e-46db-b5da-2f2536fc9026	Ryan Gosling	https://i.pravatar.cc/150?u=gosling
944e37ec-2883-477a-8665-07a1c4a9548b	Robert Pattinson	https://i.pravatar.cc/150?u=pattinson
11e4e2cc-4d82-4713-a0cf-c0e102917d98	Mahershala Ali	https://i.pravatar.cc/150?u=ali
\.


--
-- TOC entry 5297 (class 0 OID 24779)
-- Dependencies: 226
-- Data for Name: cinema; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.cinema (id, name, address, badge, created_at) FROM stdin;
f6fa371f-ea95-4457-afd8-3a8ca67a10d8	PrimeSeat Cinema Thu Duc	216 Vo Van Ngan, TP. Thu Duc, TP.HCM	IMAX	2026-09-04 13:19:23.669+07
d5385e1f-7e27-41b7-a630-ba7645d34f48	PrimeSeat Cinema Go Vap	19 Quang Trung, Q. Go Vap, TP.HCM	STANDARD	2026-09-04 13:19:23.692+07
7e7a77f0-93b0-4fcf-96e2-287f9d400e2d	PrimeSeat Cinema Quan 1	135 Nguyen Hue, Q.1, TP.HCM	IMAX	2026-09-04 13:19:23.703+07
d665c337-3b42-40dc-b18c-5cfdcfcb0421	PrimeSeat Cinema Tan Binh	11 Cuu Long, Q. Tan Binh, TP.HCM	DOLBY ATMOS	2026-09-04 13:19:23.719+07
f94f6016-f9f0-45d2-b50d-d33b8be0d068	PrimeSeat Cinema Binh Tan	158 Bui Tu Toan, Q. Binh Tan, TP.HCM	STANDARD	2026-09-04 13:19:23.737+07
b87c2c53-1843-43c8-bbab-99b9a60eff4a	PrimeSeat Cinema Ha Noi	282 Dao Tan, Q. Ba Dinh, Ha Noi	STANDARD	2026-09-04 13:19:23.755+07
\.


--
-- TOC entry 5305 (class 0 OID 24881)
-- Dependencies: 234
-- Data for Name: combo; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.combo (id, name, description, price, image, tag, created_at, name_vi, description_vi) FROM stdin;
640b5a96-c825-4c99-ac7f-f7c72fa914b3	Solo Snack	1 Regular Popcorn, 1 Regular Soda	35000	/images/snack/solo.png	Solo	2026-09-04 13:19:32.604+07	Combo Solo	1 Bắp Rang Thường, 1 Nước Ngọt Thường
c1bed4e0-19eb-487b-875d-874d58b2945e	Kid's Box	1 Small Popcorn	25000	/images/snack/kids.png	Kids	2026-09-04 13:19:32.609+07	Combo Trẻ Em	1 Bắp Rang Nhỏ
dbd5af08-23be-49bc-afcf-ade076a88008	Couple's Combo	1 Large Popcorn, 2 Regular Sodas	65000	/images/snack/couples.png	Couple	2026-09-04 13:19:32.594+07	Combo Đôi	1 Bắp Rang Lớn, 2 Nước Ngọt Thường
af4e2c9a-0dec-4093-b8b8-2bd4b9acd470	Family Pack	2 Large Popcorns, 4 Regular Sodas, 2 Candy items	100000	/images/snack/family.png	Family	2026-09-04 13:19:32.599+07	Combo Gia Đình	2 Bắp Rang Lớn, 4 Nước Ngọt Thường, 2 Kẹo
\.


--
-- TOC entry 5307 (class 0 OID 24903)
-- Dependencies: 236
-- Data for Name: food_item; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.food_item (id, name, category, price, image, created_at, name_vi) FROM stdin;
260b764f-3cae-4d16-9fbf-0ef390322b54	Cola	drinks	15000	/images/snack/drink-cola.jpeg	2026-09-04 13:19:32.633+07	Nước Cola
53d75ae2-b45a-4ad0-bed2-f3cf455f5d8f	Gummy Bears	candy	10000	/images/snack/candy-gummy.jpg	2026-09-04 13:19:32.642+07	Kẹo Dẻo Gấu
999f7d3a-a951-4b2b-85e7-c760f93fecd9	Chocolate	candy	15000	/images/snack/candy-choco.jpg	2026-09-04 13:19:32.646+07	Sô-cô-la
c01e600b-8e9e-444b-9f97-5f98ffa11339	Caramel Popcorn	popcorn	25000	/images/snack/pop-caramel.jpg	2026-09-04 13:19:32.629+07	Bắp Rang Caramel
c2eff642-9ec6-4e76-9eab-6ce156251cdb	Orange Juice	drinks	15000	/images/snack/drink-juice.jpg	2026-09-04 13:19:32.639+07	Nước Cam
cf38c9fd-f177-45ea-b999-dd381df1cb3a	Large Popcorn	popcorn	35000	/images/snack/pop-large.jpg	2026-09-04 13:19:32.625+07	Bắp Rang Lớn
e36738e3-39b5-4002-81e9-e18d21c19a03	Mineral Water	drinks	10000	/images/snack/drink-water.png	2026-09-04 13:19:32.636+07	Nước Suối
fb5357a1-2a24-4670-8676-a4fcdda6ffb1	Regular Popcorn	popcorn	20000	/images/snack/pop-regular.jpg	2026-09-04 13:19:32.619+07	Bắp Rang Thường
\.


--
-- TOC entry 5316 (class 0 OID 25195)
-- Dependencies: 245
-- Data for Name: format; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.format (id, name, is_active, sort_order, created_at, updated_at, name_vi) FROM stdin;
332db49c-419c-48d1-8b35-d76709bac4cb	2D	t	0	2026-10-02 20:13:08.387876+07	2026-10-02 20:13:08.387876+07	\N
60c7cb69-1e66-424d-8ec0-f70c835e8eb0	IMAX	t	1	2026-10-02 20:13:08.387876+07	2026-10-02 20:13:08.387876+07	\N
d27e580f-92dd-45ee-af0e-44a9200bc976	4DX	t	2	2026-10-02 20:13:08.387876+07	2026-10-02 20:13:08.387876+07	\N
\.


--
-- TOC entry 5293 (class 0 OID 24745)
-- Dependencies: 222
-- Data for Name: genre; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.genre (id, name, is_active, sort_order, name_vi) FROM stdin;
07775679-c3bf-4238-86e3-1f31267c648d	Action	t	0	Hành Động
d9d44126-3811-4166-9343-796056374966	Adventure	t	0	Phiêu Lưu
d1a44d76-7cd7-40f5-bfe5-ab8d445a62ea	Comedy	t	0	Hài
4a7fa928-fd13-4977-a427-47400f43b591	Drama	t	0	Tâm Lý
9adc830e-43fc-4dbb-b5d4-81fd46f573af	Horror	t	0	Kinh Dị
e5424b39-6656-429b-98e5-2aadab3bff74	Romance	t	0	Tình Cảm
c39844ec-485c-41fe-a985-4491f04a0b6f	Sci-Fi	t	0	Khoa Học Viễn Tưởng
94644350-6cef-4f80-8776-2b9beb6d2973	Thriller	t	0	Giật Gân
\.


--
-- TOC entry 5292 (class 0 OID 24727)
-- Dependencies: 221
-- Data for Name: movie; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.movie (id, title, slug, synopsis, director, language, duration, release_date, age_rating, poster_url, rating, status, created_at, updated_at, featured_description, featured_from, featured_label, featured_order, featured_to, is_featured, synopsis_vi, featured_label_vi, featured_description_vi) FROM stdin;
f60b329d-bd11-49f6-99dc-c7dc5a46f0c9	The Deep	the-deep	A deep-sea expedition uncovers terrifying secrets lurking in the ocean's depths.	James Cameron	English	0	2025-12-20	PG-13	https://m.media-amazon.com/images/I/51zbb0xr4GL._AC_.jpg	0.0	coming_soon	2026-09-04 13:19:23.595+07	2026-09-04 13:19:23.595+07	\N	\N	\N	\N	\N	f	Một chuyến thám hiểm biển sâu phát hiện những bí mật kinh hoàng đang ẩn náu dưới đáy đại dương.	\N	\N
183bb1cb-3d11-455d-87c6-133bfceba823	Wonder Woman 1984	wonder-woman-1984	Wonder Woman squares off against the Cheetah, a villainess who possesses superhuman strength and agility.	Patty Jenkins	English	0	2025-12-25	PG-13	https://m.media-amazon.com/images/I/51D-7LjfJiL._AC_.jpg	0.0	coming_soon	2026-09-04 13:19:23.627+07	2026-09-04 13:19:23.627+07	\N	\N	\N	\N	\N	f	Wonder Woman đối đầu với Cheetah, một nữ ác nhân sở hữu sức mạnh và sự nhanh nhẹn siêu phàm.	\N	\N
fd6ccccf-dc67-4bd4-956b-3b314c7bc22a	Shang-Chi and the Legend of the Ten Rings	shang-chi-and-the-legend-of-the-ten-rings	Shang-Chi must confront the past he thought he left behind when he is drawn into the web of the mysterious Ten Rings organization.	Destin Daniel Cretton	English	0	2025-11-05	PG-13	https://m.media-amazon.com/images/I/71M9kkXbmSL._AC_SY679_.jpg	0.0	coming_soon	2026-09-04 13:19:23.647+07	2026-09-04 13:19:23.647+07	\N	\N	\N	\N	\N	f	Shang-Chi buộc phải đối mặt với quá khứ mà anh tưởng đã bỏ lại phía sau khi bị cuốn vào mạng lưới của tổ chức Thập Luân bí ẩn.	\N	\N
d48306ec-ab59-468e-8ac2-014a7bdba0a3	Divided	divided	In the near future, a group of strangers find themselves trapped in a mysterious and deadly building.	James DeMonaco	English	108	2024-03-15	R	https://cdn.dribbble.com/userupload/35223132/file/original-ef853765fc767c6f1d0648662220c2a3.jpg?resize=752x&vertical=center	7.8	now_showing	2026-09-04 13:19:23.487+07	2026-09-04 13:19:23.487+07	\N	\N	\N	\N	\N	f	Trong tương lai gần, một nhóm người xa lạ bỗng thấy mình bị mắc kẹt trong một tòa nhà bí ẩn đầy chết chóc.	\N	\N
3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	Oppenheimer	oppenheimer	The story of American physicist J. Robert Oppenheimer and his role in the development of the atomic bomb.	Christopher Nolan	English	180	2023-07-21	R	https://upload.wikimedia.org/wikipedia/en/4/4a/Oppenheimer_%28film%29.jpg	8.4	now_showing	2026-09-04 13:19:23.557+07	2026-09-04 13:19:23.557+07	\N	\N	\N	\N	\N	f	Câu chuyện về nhà vật lý người Mỹ J. Robert Oppenheimer và vai trò của ông trong việc phát triển bom nguyên tử.	\N	\N
92fdc560-a622-4815-b002-49b3edfb445e	Joker	joker	A mentally troubled stand-up comedian embarks on a downward spiral that leads to the creation of an iconic villain.	Todd Phillips	English	122	2019-10-04	R	https://cdn11.bigcommerce.com/s-ydriczk/images/stencil/1280w/products/89058/93685/Joker-2019-Final-Style-steps-Poster-buy-original-movie-posters-at-starstills__62518.1669120603.jpg?c=2	8.2	now_showing	2026-09-04 13:19:23.463+07	2026-09-04 13:19:23.463+07	\N	\N	\N	\N	\N	f	Một diễn viên hài độc thoại gặp vấn đề tâm lý dấn thân vào vòng xoáy sa ngã, dẫn đến sự ra đời của một tên ác nhân khét tiếng.	\N	\N
79b332cd-e1b9-4fbc-bf30-20ef8e3b8f4c	Final Destination	final-destination	A young man has a premonition of a deadly accident and saves several of his classmates, only for Death to come for them one by one.	Zack Lipovsky	English	0	2025-05-16	R	https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRYW-jtF1yrYxp4mqeCvrMGNYwIvEIDCAPUCYQWJ1WyKvbCKBvyMkbJX69I&s=10	0.0	coming_soon	2026-09-04 13:19:23.579+07	2026-09-04 13:19:23.579+07	\N	\N	\N	\N	\N	f	Một chàng trai trẻ linh cảm thấy một tai nạn chết người và cứu được một số bạn học, để rồi Tử Thần lần lượt tìm đến từng người.	\N	\N
3bd56754-102a-400e-a452-0b67c34f747c	Hercules	hercules	The son of Zeus must fight to live up to his divine heritage and become the hero he was destined to be.	Brett Ratner	English	0	2025-07-25	PG-13	https://upload.wikimedia.org/wikipedia/en/6/65/Hercules_%281997_film%29_poster.jpg	0.0	coming_soon	2026-09-04 13:19:23.61+07	2026-09-04 13:19:23.61+07	\N	\N	\N	\N	\N	f	Con trai của thần Zeus phải chiến đấu để xứng đáng với dòng máu thần thánh và trở thành người anh hùng như định mệnh đã an bài.	\N	\N
a3a98f0d-362c-46ae-a190-e6e105d18bc0	Jurassic World Rebirth	jurassic-world-rebirth	A team races to extract genetic material from the most dangerous dinosaurs on the island.	Gareth Edwards	English	133	2025-07-02	PG-13	https://m.media-amazon.com/images/M/MV5BNjg2NTcwYWQtYzk4NS00MTJhLWEzZjItMzIxNjk3YzlkYzU0XkEyXkFqcGc@._V1_.jpg	7.0	now_showing	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Một đội đặc nhiệm chạy đua để trích xuất vật liệu di truyền từ những con khủng long nguy hiểm nhất trên đảo.	\N	\N
32cecd54-f6ce-4281-b441-0a2a1e1ad697	F1	f1	A former driver comes out of retirement to mentor a rookie and lead an underdog racing team.	Joseph Kosinski	English	155	2025-06-27	P	https://m.media-amazon.com/images/M/MV5BNGI0MDI4NjEtOWU3ZS00ODQyLWFhYTgtNGYxM2ZkM2Q2YjE3XkEyXkFqcGc@._V1_.jpg	8.0	now_showing	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Một cựu tay đua giã từ đường đua trở lại để dìu dắt một tân binh và dẫn dắt một đội đua yếu thế.	\N	\N
ac224dfe-548f-4915-8d91-1daa4d9b8aed	Star Wars: Starfighter	star-wars-starfighter	A lone pilot and his nephew are drawn into a conflict at the edge of the galaxy.	Shawn Levy	English	140	2027-05-28	PG-13	https://m.media-amazon.com/images/M/MV5BZWFkM2JmMDktNWEyNS00NGRkLTk3NDMtMzA5YjQyMTM0NWI5XkEyXkFqcGc@._V1_.jpg	0.0	coming_soon	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Một phi công đơn độc cùng cháu trai của mình bị cuốn vào một cuộc xung đột ở rìa thiên hà.	\N	\N
5b4927d9-c68b-4df4-9c83-500379d4a0d8	Spider-Man: Beyond the Spider-Verse	beyond-the-spider-verse	Miles Morales is launched across the multiverse into a final battle for every world.	Joaquim Dos Santos	English	140	2027-03-31	P	https://m.media-amazon.com/images/M/MV5BYjkwOWViYzYtMDQzNi00N2U0LWIxYTktNWE2ZDYyM2FhN2M5XkEyXkFqcGc@._V1_.jpg	0.0	coming_soon	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Miles Morales bị ném xuyên đa vũ trụ vào trận chiến cuối cùng vì mọi thế giới.	\N	\N
fa1072d9-659c-4d98-b570-298723fce909	The Legend of Zelda	the-legend-of-zelda	A young hero and the princess of Hyrule fight to stop a rising darkness.	Wes Ball	English	130	2027-03-26	PG-13	https://m.media-amazon.com/images/M/MV5BMmZkMjMwYWYtYWU0YS00MjEyLWJhZGMtNDgzZThkN2M1NDdiXkEyXkFqcGc@._V1_.jpg	0.0	coming_soon	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Một chàng anh hùng trẻ tuổi cùng công chúa xứ Hyrule chiến đấu để ngăn chặn bóng tối đang trỗi dậy.	\N	\N
4c0e86ef-bda0-48f5-98f8-f54e8b740e7e	Dune: Messiah	dune-messiah	Paul Atreides must reckon with the political and personal consequences of his reign.	Denis Villeneuve	English	165	2026-12-18	PG-13	https://upload.wikimedia.org/wikipedia/en/7/7b/Dune_Part_Three_poster.jpg	0.0	coming_soon	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Paul Atreides phải đối mặt với những hệ quả chính trị và cá nhân từ triều đại của chính mình.	\N	\N
b99c47ef-8435-4032-b15d-e55c2d07c7c3	Avengers: Doomsday	avengers-doomsday	The Avengers unite against a catastrophe that threatens every world in the multiverse.	Anthony & Joe Russo	English	190	2026-12-18	PG-13	https://m.media-amazon.com/images/M/MV5BNGEwYWZkN2UtOTQ5Mi00MGQzLWEzNjYtMWMyNDBkMTkzMWNkXkEyXkFqcGc@._V1_.jpg	0.0	coming_soon	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Các Avengers hợp lực chống lại một thảm họa đe dọa mọi thế giới trong đa vũ trụ.	\N	\N
5a4b9bd2-191f-4e23-bd2e-044aab22c28d	Five Nights at Freddy's 2	five-nights-at-freddys-2	A new security guard faces the haunted legacy of Freddy Fazbears over five nights.	Emma Tammi	English	100	2026-12-05	PG-13	https://m.media-amazon.com/images/M/MV5BZmQ3NmIxNTgtYjFiNS00NzliLWI0YzAtZDkxY2E0YWIxZDEwXkEyXkFqcGc@._V1_.jpg	0.0	coming_soon	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Một bảo vệ mới đối mặt với di sản bị ám của Freddy Fazbear trong suốt năm đêm.	\N	\N
43c04808-8973-4ffe-8ed3-24835d6c7248	The Hunger Games: Sunrise on the Reaping	sunrise-on-the-reaping	A young Haymitch Abernathy is selected for the 50th Hunger Games.	Francis Lawrence	English	145	2026-11-20	PG-13	https://m.media-amazon.com/images/M/MV5BNjEzYTE2ODEtNzY5Zi00ZmVmLWEyYzEtYjdlZWU2NjcyYzMzXkEyXkFqcGc@._V1_.jpg	0.0	coming_soon	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Haymitch Abernathy thời trẻ bị chọn tham gia Đấu Trường Sinh Tử lần thứ 50.	\N	\N
6baa3d88-00d7-4723-9291-c7b8b4c17f58	Predator: Badlands	predator-badlands	A young Predator outcast forms an unlikely bond with a human on a colonized planet.	Dan Trachtenberg	English	105	2026-11-13	R	https://m.media-amazon.com/images/M/MV5BNTdjZGUxMTItNjRkNS00N2VhLWE4MjMtMjVhODMwMGIxNjUwXkEyXkFqcGc@._V1_.jpg	0.0	coming_soon	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Một Predator trẻ tuổi bị ruồng bỏ tạo nên mối gắn kết bất ngờ với một con người trên hành tinh thuộc địa.	\N	\N
349868fa-641c-4fc1-874a-37f9b0186b07	Mortal Kombat 2	mortal-kombat-2	Earthrealm champions return to the tournament to face Shang Tsung deadliest warriors.	Simon McQuoid	English	110	2026-10-24	R	https://m.media-amazon.com/images/M/MV5BNTg2YWNkN2EtMzc1Ny00ZTBhLWFmYTItMmMyNzhjNjhhNmVhXkEyXkFqcGc@._V1_.jpg	0.0	coming_soon	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Các chiến binh của Earthrealm trở lại giải đấu để đối đầu với những chiến binh nguy hiểm nhất của Shang Tsung.	\N	\N
37e32304-ecb9-40a6-9483-086757e98f82	The Batman Part II	the-batman-part-ii	Batman faces a new wave of terror as a mysterious killer targets the elite of Gotham.	Matt Reeves	English	180	2026-10-02	PG-13	https://m.media-amazon.com/images/M/MV5BMDlkYmJlNmEtMjg5NC00MTk2LThiOGYtYTAyZGI5ZGRjMDA2XkEyXkFqcGc@._V1_.jpg	0.0	coming_soon	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Batman đối mặt với làn sóng khủng bố mới khi một kẻ giết người bí ẩn nhắm vào giới thượng lưu Gotham.	\N	\N
e470de61-1c17-4195-88ee-a708a1b53bcf	Zootopia 2	zootopia-2	Judy and Nick take on a case that leads them deep into the city underbelly.	Jared Bush	English	108	2025-11-26	P	https://m.media-amazon.com/images/M/MV5BYjg1Mjc3MjQtMTZjNy00YWVlLWFhMWEtMWI3ZTgxYjJmNmRlXkEyXkFqcGc@._V1_.jpg	7.6	now_showing	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Judy và Nick nhận một vụ án dẫn họ vào sâu trong thế giới ngầm của thành phố.	\N	\N
2b78b473-e498-4100-b278-4c3abcf75200	Lilo & Stitch	lilo-and-stitch	A lonely Hawaiian girl adopts a strange blue creature who may not be a dog after all.	Dean Fleischer Camp	English	108	2025-05-23	P	https://m.media-amazon.com/images/M/MV5BYmFmZjM1ZTEtYzQ5ZS00MTRmLTkzMDktYWMxNTg2NGE3YjY4XkEyXkFqcGc@._V1_.jpg	7.3	now_showing	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Một cô bé Hawaii cô đơn nhận nuôi một sinh vật xanh kỳ lạ mà có lẽ chẳng phải chó.	\N	\N
083b7f00-28df-45bb-acfa-b51f806d6d71	Sinners	sinners	Twin brothers return to their hometown only to encounter an even greater evil.	Ryan Coogler	English	137	2025-04-18	R	https://m.media-amazon.com/images/M/MV5BNjIwZWY4ZDEtMmIxZS00NDA4LTg4ZGMtMzUwZTYyNzgxMzk5XkEyXkFqcGc@._V1_.jpg	8.3	now_showing	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Hai anh em sinh đôi trở về quê nhà chỉ để chạm trán một thế lực tà ác còn lớn hơn.	\N	\N
cda34e19-d0de-4996-9c7a-8e9aacc4753d	A Minecraft Movie	a-minecraft-movie	Four misfits are pulled through a portal into the blocky Overworld where imagination is the only rule.	Jared Hess	English	101	2025-04-04	P	https://m.media-amazon.com/images/M/MV5BYzFjMzNjOTktNDBlNy00YWZhLWExYTctZDcxNDA4OWVhOTJjXkEyXkFqcGc@._V1_.jpg	7.1	now_showing	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Bốn kẻ lạc loài bị hút qua cánh cổng vào thế giới Overworld vuông vức, nơi trí tưởng tượng là luật lệ duy nhất.	\N	\N
306a0398-0ba0-4665-93f4-2f72348bc52f	Nosferatu	nosferatu	A young woman is haunted by an ancient vampire in 1830s Germany.	Robert Eggers	English	132	2024-12-25	R	https://m.media-amazon.com/images/M/MV5BY2FhZGE3NmEtNWJjOC00NDI1LWFhMTQtMjcxNmQzZmEwNGIzXkEyXkFqcGc@._V1_.jpg	7.9	now_showing	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Một phụ nữ trẻ bị một ma cà rồng cổ đại ám ảnh ở nước Đức những năm 1830.	\N	\N
f49538c2-57c9-4c70-91ba-922a9b2a7cdc	Moana 2	moana-2	Moana voyages across the seas with a new crew of unlikely wayfarers.	David G. Derrick III	English	100	2024-11-27	P	https://m.media-amazon.com/images/M/MV5BZDUxNThhYTUtYjgxNy00MGQ4LTgzOTEtZjg1YTU5NTcwNThlXkEyXkFqcGc@._V1_.jpg	7.4	now_showing	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Moana dong buồm vượt đại dương cùng một thủy thủ đoàn mới toàn những kẻ lữ hành bất đắc dĩ.	\N	\N
1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	Wicked	wicked	The unlikely friendship of Elphaba and Glinda before they become the witches of Oz.	Jon M. Chu	English	160	2024-11-22	P	https://m.media-amazon.com/images/M/MV5BOWMwYjYzYmMtMWQ2Ni00NWUwLTg2MzAtYzkzMDBiZDIwOTMwXkEyXkFqcGc@._V1_.jpg	8.1	now_showing	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Tình bạn khó tin giữa Elphaba và Glinda trước khi họ trở thành những phù thủy xứ Oz.	\N	\N
b686decb-715b-4aec-9752-9f0ea7be1ed1	Deadpool & Wolverine	deadpool-and-wolverine	Wade Wilson is pulled into a new universe and teams up with a reluctant Wolverine to save their worlds.	Shawn Levy	English	128	2024-07-26	R	https://m.media-amazon.com/images/M/MV5BZTk5ODY0MmQtMzA3Ni00NGY1LThiYzItZThiNjFiNDM4MTM3XkEyXkFqcGc@._V1_.jpg	7.7	now_showing	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Wade Wilson bị kéo vào một vũ trụ mới và bắt tay với một Wolverine miễn cưỡng để cứu lấy thế giới của họ.	\N	\N
0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	Inside Out 2	inside-out-2	Riley enters her teenage years as Headquarters undergoes a sudden demolition to make room for new emotions.	Kelsey Mann	English	96	2024-06-14	P	https://m.media-amazon.com/images/M/MV5BYWY3MDE2Y2UtOTE3Zi00MGUzLTg2MTItZjE1ZWVkMGVlODRmXkEyXkFqcGc@._V1_.jpg	7.8	now_showing	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Riley bước vào tuổi teen khi Tổng Hành Dinh cảm xúc bất ngờ bị phá dỡ để nhường chỗ cho những cảm xúc mới.	\N	\N
c28ed76f-6286-4744-a0c5-237a427f1c8d	Godzilla x Kong: The New Empire	godzilla-x-kong	Godzilla and Kong face a colossal hidden threat that challenges their existence and our own.	Adam Wingard	English	115	2024-03-29	PG-13	https://m.media-amazon.com/images/M/MV5BMTY0N2MzODctY2ExYy00OWYxLTkyNDItMTVhZGIxZjliZjU5XkEyXkFqcGc@._V1_.jpg	7.3	now_showing	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	\N	\N	\N	\N	\N	f	Godzilla và Kong đối mặt với một mối đe dọa khổng lồ ẩn giấu, thách thức sự tồn tại của chúng và của cả nhân loại.	\N	\N
fb6daf10-29ff-421f-a7e9-6170757f0298	Interstellar	interstellar	When Earth becomes uninhabitable in the future, a farmer and ex-NASA pilot is tasked with piloting a spacecraft along with a team of researchers to find a new planet for humanity.	Christopher Nolan	English	169	2014-11-07	PG-13	/images/hero-interstellar.jpg	8.7	now_showing	2026-09-04 13:19:23.398+07	2026-09-04 13:19:23.398+07	Journey through the unknown reaches of the galaxy in this award-winning cinematic masterpiece that redefines the science fiction genre.	2026-01-01	Featured Today	1	\N	t	Khi Trái Đất dần trở nên không thể sinh sống trong tương lai, một nông dân đồng thời là cựu phi công NASA được giao nhiệm vụ lái tàu vũ trụ cùng một nhóm nhà nghiên cứu để tìm kiếm hành tinh mới cho nhân loại.	Nổi Bật Hôm Nay	Hành trình xuyên qua những vùng xa xôi chưa biết của thiên hà trong kiệt tác điện ảnh đoạt giải thưởng, tác phẩm đã tái định nghĩa thể loại khoa học viễn tưởng.
eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	Avengers	avengers	Earth's mightiest heroes must come together and learn to fight as a team if they are going to stop the mischievous Loki and his alien army from enslaving humanity.	Joss Whedon	English	143	2012-05-04	PG-13	https://i.ebayimg.com/images/g/wy8AAOSwGMFcv5s2/s-l1200.jpg	8.5	now_showing	2026-09-04 13:19:23.433+07	2026-09-04 13:19:23.433+07	Earth's mightiest heroes must come together and learn to fight as a team if they are going to stop the mischievous Loki and his alien army from enslaving humanity.	2026-01-01	Now Playing	2	\N	t	Những anh hùng mạnh nhất của Trái Đất phải đoàn kết và học cách chiến đấu như một đội nếu muốn ngăn chặn Loki xảo quyệt cùng đội quân ngoài hành tinh của hắn đang âm mưu nô dịch nhân loại.	Đang Chiếu	Những anh hùng mạnh nhất của Trái Đất phải đoàn kết và học cách chiến đấu như một đội nếu muốn ngăn chặn Loki xảo quyệt cùng đội quân ngoài hành tinh của hắn đang âm mưu nô dịch nhân loại.
33413b36-db50-439e-ba5e-712f2cdcff2c	Inception	inception	A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O.	Christopher Nolan	English	148	2010-07-16	PG-13	https://upload.wikimedia.org/wikipedia/en/2/2e/Inception_%282010%29_theatrical_poster.jpg	8.8	now_showing	2026-09-04 13:19:23.5+07	2026-09-04 13:19:23.5+07	A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O.	2026-01-01	Critic's Choice	3	\N	t	Một tên trộm đánh cắp bí mật doanh nghiệp bằng công nghệ xâm nhập giấc mơ được giao nhiệm vụ ngược lại: gieo một ý tưởng vào tâm trí của một vị giám đốc.	Lựa Chọn Của Giới Phê Bình	Một tên trộm đánh cắp bí mật doanh nghiệp bằng công nghệ xâm nhập giấc mơ được giao nhiệm vụ ngược lại: gieo một ý tưởng vào tâm trí của một vị giám đốc.
816462de-aa8e-41ad-b09f-9f40e5447c45	The Dark Knight	the-dark-knight	When the menace known as the Joker wreaks havoc and chaos on the people of Gotham, Batman must accept one of the greatest psychological tests of his ability to fight injustice.	Christopher Nolan	English	152	2008-07-18	PG-13	https://m.media-amazon.com/images/M/MV5BMTMxNTMwODM0NF5BMl5BanBnXkFtZTcwODAyMTk2Mw@@._V1_.jpg	9.0	now_showing	2026-09-04 13:19:23.524+07	2026-09-04 13:19:23.524+07	When the menace known as the Joker wreaks havoc and chaos on the people of Gotham, Batman must accept one of the greatest psychological and physical tests of his ability to fight injustice.	2026-01-01	Popular Pick	4	\N	t	Khi kẻ ác mang tên Joker gieo rắc hỗn loạn và tàn phá khắp Gotham, Batman buộc phải chấp nhận một trong những thử thách tâm lý lớn nhất trong khả năng chống lại bất công của mình.	Được Yêu Thích	Khi kẻ ác mang tên Joker gieo rắc hỗn loạn và tàn phá khắp người dân Gotham, Batman buộc phải chấp nhận một trong những thử thách tâm lý và thể chất lớn nhất trong khả năng chống lại bất công của mình.
2868e707-bd8e-46d0-82b1-5e6c76974350	Avatar: Fire and Ash	avatar-fire-and-ash	The Sully family meets a new volcanic tribe on Pandora as the Ash People rise.	James Cameron	English	195	2025-12-19	PG-13	https://m.media-amazon.com/images/M/MV5BZDYxY2I1OGMtN2Y4MS00ZmU1LTgyNDAtODA0MzAyYjI0N2Y2XkEyXkFqcGc@._V1_.jpg	8.2	now_showing	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	James Cameron returns to Pandora with the Sully family.	2026-09-01	Now Playing	1	2026-10-31	t	Gia đình Sully gặp gỡ một bộ tộc núi lửa mới trên Pandora khi Tộc Tro trỗi dậy.	Đang Chiếu	James Cameron trở lại Pandora cùng gia đình Sully.
cf4c4a2d-c533-401b-9ed0-da113b0f0afd	Dune: Part Two	dune-part-two	Paul Atreides unites with Chani and the Fremen while seeking revenge against those who destroyed his family.	Denis Villeneuve	English	166	2024-03-01	PG-13	https://m.media-amazon.com/images/M/MV5BNTc0YmQxMjEtODI5MC00NjFiLTlkMWUtOGQ5NjFmYWUyZGJhXkEyXkFqcGc@._V1_.jpg	8.6	now_showing	2026-09-27 11:32:31.470002+07	2026-09-27 11:32:31.470002+07	Paul Atreides unites with the Fremen on a path of revenge.	2026-09-01	Epic Sci-Fi Event	2	2026-10-31	t	Paul Atreides hợp lực cùng Chani và người Fremen, đồng thời tìm cách trả thù những kẻ đã hủy diệt gia đình mình.	Sự Kiện Khoa Học Viễn Tưởng	Paul Atreides hợp lực cùng người Fremen trên con đường trả thù.
\.


--
-- TOC entry 5296 (class 0 OID 24770)
-- Dependencies: 225
-- Data for Name: movie_cast; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.movie_cast (movie_id, cast_id, role_name) FROM stdin;
fb6daf10-29ff-421f-a7e9-6170757f0298	1be24194-1836-4dd5-a246-a2fe4325d11b	Cooper
fb6daf10-29ff-421f-a7e9-6170757f0298	90e3b069-ec76-4886-b933-d66df445ec7f	Brand
eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	63d12550-562d-4ede-92a7-e6f572096227	Iron Man
eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	bc82c622-e9e1-4345-aa82-465f5c98c244	Captain America
eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	d9a23db2-6bf1-42ea-baef-6100340690c0	Black Widow
92fdc560-a622-4815-b002-49b3edfb445e	32cc6925-eaef-4fa6-b0bb-c1917b85e8f9	Arthur Fleck
33413b36-db50-439e-ba5e-712f2cdcff2c	085b09d9-1dd7-48d5-b311-3fd8972d27c7	Cobb
816462de-aa8e-41ad-b09f-9f40e5447c45	26b43961-cd94-41ac-a338-43a8034a0639	Batman
816462de-aa8e-41ad-b09f-9f40e5447c45	f4f377a8-7bdc-4780-a03e-d8e1c9ed49a0	Joker
3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	0bb7b79b-9c65-4d2b-a20e-91059490e7d2	Oppenheimer
3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	b41da9d1-defa-4cf5-a91a-57dcfb872842	Kitty Oppenheimer
183bb1cb-3d11-455d-87c6-133bfceba823	616a228b-52e8-488d-9722-f7685e8a1e7d	Barbara Minerva
3bd56754-102a-400e-a452-0b67c34f747c	b925c839-c7bd-454a-ab21-441488229660	Autolycus
183bb1cb-3d11-455d-87c6-133bfceba823	80b80c53-4846-4ef1-86df-8d9768a1220e	Steve Trevor
79b332cd-e1b9-4fbc-bf30-20ef8e3b8f4c	a4fd42c2-5dbd-4802-a29f-48a0bb123ffe	Lead Role
183bb1cb-3d11-455d-87c6-133bfceba823	b8e6d203-29ab-4d9f-91ab-f0adeea6d735	Maxwell Lord
f60b329d-bd11-49f6-99dc-c7dc5a46f0c9	ecff1387-f212-44de-8c7a-0ca2f2003f48	Captain Marcus Cole
79b332cd-e1b9-4fbc-bf30-20ef8e3b8f4c	bf1751c1-b189-420f-bf6a-89b95302c34c	William Bludworth
f60b329d-bd11-49f6-99dc-c7dc5a46f0c9	c89b7166-c533-4574-998a-b85612d66de9	Dr. Elara Vance
3bd56754-102a-400e-a452-0b67c34f747c	b6471867-a2d7-476f-8644-ca65c128b0d2	Hercules
d48306ec-ab59-468e-8ac2-014a7bdba0a3	7a863b3f-a6d8-42ae-81a8-5a6414e8b913	Leo Barnes
d48306ec-ab59-468e-8ac2-014a7bdba0a3	e7f89561-8b6f-4184-aa73-19991b20a9df	Caleb Tucker
3bd56754-102a-400e-a452-0b67c34f747c	1c264994-9a55-45a5-9311-e9ab7fd99981	Amphitryon
fd6ccccf-dc67-4bd4-956b-3b314c7bc22a	8d8bc59a-bf4d-4f59-9f1b-ff28a0e4009f	Katy
d48306ec-ab59-468e-8ac2-014a7bdba0a3	3663e354-aa7a-4317-8609-2cc01512a70a	Elena
fd6ccccf-dc67-4bd4-956b-3b314c7bc22a	e8a1d5cd-d1cf-4ae1-9563-c3622b880ea3	Shang-Chi
183bb1cb-3d11-455d-87c6-133bfceba823	e652ebc6-c2d4-416c-a040-741210dc8c44	Diana Prince
fd6ccccf-dc67-4bd4-956b-3b314c7bc22a	5f016959-03be-4241-87e8-359610c414a3	Xu Wenwu
b99c47ef-8435-4032-b15d-e55c2d07c7c3	63d12550-562d-4ede-92a7-e6f572096227	Doctor Doom
b99c47ef-8435-4032-b15d-e55c2d07c7c3	bc82c622-e9e1-4345-aa82-465f5c98c244	Captain America
a3a98f0d-362c-46ae-a190-e6e105d18bc0	d9a23db2-6bf1-42ea-baef-6100340690c0	Zora Bennett
b99c47ef-8435-4032-b15d-e55c2d07c7c3	b8e6d203-29ab-4d9f-91ab-f0adeea6d735	Reed Richards
2868e707-bd8e-46d0-82b1-5e6c76974350	ecff1387-f212-44de-8c7a-0ca2f2003f48	Jake Sully
f49538c2-57c9-4c70-91ba-922a9b2a7cdc	b6471867-a2d7-476f-8644-ca65c128b0d2	Maui
b99c47ef-8435-4032-b15d-e55c2d07c7c3	fd2a2f41-4a5b-40eb-89ab-34ee726d7916	Sue Storm
2868e707-bd8e-46d0-82b1-5e6c76974350	b87b6443-7de0-4a6d-a12d-1b35bff81239	Neytiri
4c0e86ef-bda0-48f5-98f8-f54e8b740e7e	266ff85f-757c-45fb-b226-3da03e12d64f	Princess Irulan
4c0e86ef-bda0-48f5-98f8-f54e8b740e7e	a8fe797a-980b-4478-a91a-bd9fcb83af5b	Chani
cf4c4a2d-c533-401b-9ed0-da113b0f0afd	a8fe797a-980b-4478-a91a-bd9fcb83af5b	Chani
f49538c2-57c9-4c70-91ba-922a9b2a7cdc	7e38c532-e830-4c02-a9d7-0529f8a8218e	Moana
fa1072d9-659c-4d98-b570-298723fce909	a1c8fe08-d4a2-459d-8d9d-4161808d5660	Princess Zelda
1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	48e9b907-ab13-4b4c-852c-b2e42f77b118	Glinda
1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	0c844c1c-ccd8-48af-95dc-fb86592e9e40	Elphaba
c28ed76f-6286-4744-a0c5-237a427f1c8d	f2eac47f-08cb-4a2a-a514-9c74082ceb12	Ilene Andrews
37e32304-ecb9-40a6-9483-086757e98f82	031da53e-b683-4c0e-bd34-f63f5065bbd3	Selina Kyle
cf4c4a2d-c533-401b-9ed0-da113b0f0afd	17c688da-bd1f-45ed-96b3-f8cbacfa8930	Feyd-Rautha Harkonnen
ac224dfe-548f-4915-8d91-1daa4d9b8aed	e1f4b3a9-332d-4cba-b7e1-3c602b8a3b20	Navigator
b686decb-715b-4aec-9752-9f0ea7be1ed1	6bfe47fe-845d-48c3-87c4-516176f89ebe	Wade Wilson
a3a98f0d-362c-46ae-a190-e6e105d18bc0	d45e02bf-cc5d-4323-a8da-f2f7a4c9e199	Dr. Henry Loomis
306a0398-0ba0-4665-93f4-2f72348bc52f	5cfef9a5-eee4-4a37-9931-dfa9c85ed415	Ellen Hutter
306a0398-0ba0-4665-93f4-2f72348bc52f	9d366c23-38a9-49d8-a6f0-b489cbe428f6	Thomas Hutter
e470de61-1c17-4195-88ee-a708a1b53bcf	a0c85ad7-4bf8-4352-8d83-66cc37f692e9	Nick Wilde
083b7f00-28df-45bb-acfa-b51f806d6d71	ef560620-2af0-4371-b337-9ca49cb45c0a	Stack
5a4b9bd2-191f-4e23-bd2e-044aab22c28d	1681cb29-1cef-4bee-94b0-8c64c1158363	Steve Raglan
32cecd54-f6ce-4281-b441-0a2a1e1ad697	cda651d0-7f01-40fb-a456-3d43f0562bbb	Joshua Pearce
4c0e86ef-bda0-48f5-98f8-f54e8b740e7e	f8deffc2-9270-4b9f-ad30-759dc4bc72d0	Paul Atreides
cf4c4a2d-c533-401b-9ed0-da113b0f0afd	f8deffc2-9270-4b9f-ad30-759dc4bc72d0	Paul Atreides
5b4927d9-c68b-4df4-9c83-500379d4a0d8	87d0d45b-65f7-4ff1-a278-6715d6a5ffba	Miles Morales
6baa3d88-00d7-4723-9291-c7b8b4c17f58	2fb19cb2-2cf6-483a-9998-704bc3439480	The Being
0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	0a3457a8-e9bf-441f-8647-30a4f0f870c9	Joy
cda34e19-d0de-4996-9c7a-8e9aacc4753d	62257225-7ae0-4c63-a564-565ebe156d45	Steve
32cecd54-f6ce-4281-b441-0a2a1e1ad697	bab35b6c-6dfb-419c-a8a9-46d3076d7f1b	Sonny Hayes
e470de61-1c17-4195-88ee-a708a1b53bcf	fe3ab3aa-c515-4590-bec3-252e83b825e0	Judy Hopps
43c04808-8973-4ffe-8ed3-24835d6c7248	b5098025-67ed-4695-841d-90a309acf5e3	Maysilee Donner
2868e707-bd8e-46d0-82b1-5e6c76974350	be929ac2-5e57-4c89-acae-8fd4bb9f33d0	Miles Quaritch
349868fa-641c-4fc1-874a-37f9b0186b07	7790a29c-a22d-4958-9020-73e0ae4c1567	Cole Young
cda34e19-d0de-4996-9c7a-8e9aacc4753d	7b696002-43f5-4ddb-834d-27f8593059f5	Garrett
cf4c4a2d-c533-401b-9ed0-da113b0f0afd	9b6576af-0d6d-4546-bc84-b2233b3a3113	Lady Jessica
c28ed76f-6286-4744-a0c5-237a427f1c8d	85747292-9e82-435c-980c-f71e2cc2967a	Bernie Hayes
43c04808-8973-4ffe-8ed3-24835d6c7248	510ec20d-7bd2-4cac-a50a-47e667dbbcc5	Haymitch Abernathy
349868fa-641c-4fc1-874a-37f9b0186b07	b072c11e-2aef-4784-9c8f-07d52107b3df	Johnny Cage
b686decb-715b-4aec-9752-9f0ea7be1ed1	eec25310-6ac4-45bb-ac3b-50dede41d8c2	Logan
0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	e76e7205-64a8-4026-89c6-9d19f6b1db2a	Anxiety
fa1072d9-659c-4d98-b570-298723fce909	44988cd2-02dc-4b1e-b8e0-543ab4514a2a	Link
5b4927d9-c68b-4df4-9c83-500379d4a0d8	23070977-651e-460a-b1b5-29d3516f0ddf	Gwen Stacy
083b7f00-28df-45bb-acfa-b51f806d6d71	23070977-651e-460a-b1b5-29d3516f0ddf	Mary
306a0398-0ba0-4665-93f4-2f72348bc52f	3c2d80c4-441a-4ea5-84c1-fa11ab13d818	Count Orlok
2b78b473-e498-4100-b278-4c3abcf75200	fbe47b31-4894-47cc-94b9-2f2245a6435d	Lilo
2b78b473-e498-4100-b278-4c3abcf75200	73781f24-7ab1-4974-8675-3fa8e9af571e	Jumba Jookiba
ac224dfe-548f-4915-8d91-1daa4d9b8aed	f1f41ea7-3e7e-46db-b5da-2f2536fc9026	Starfighter Pilot
37e32304-ecb9-40a6-9483-086757e98f82	944e37ec-2883-477a-8665-07a1c4a9548b	Bruce Wayne
a3a98f0d-362c-46ae-a190-e6e105d18bc0	11e4e2cc-4d82-4713-a0cf-c0e102917d98	Duncan
\.


--
-- TOC entry 5294 (class 0 OID 24754)
-- Dependencies: 223
-- Data for Name: movie_genre; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.movie_genre (movie_id, genre_id) FROM stdin;
fb6daf10-29ff-421f-a7e9-6170757f0298	c39844ec-485c-41fe-a985-4491f04a0b6f
fb6daf10-29ff-421f-a7e9-6170757f0298	4a7fa928-fd13-4977-a427-47400f43b591
fb6daf10-29ff-421f-a7e9-6170757f0298	d9d44126-3811-4166-9343-796056374966
eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	c39844ec-485c-41fe-a985-4491f04a0b6f
eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	07775679-c3bf-4238-86e3-1f31267c648d
eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	d9d44126-3811-4166-9343-796056374966
92fdc560-a622-4815-b002-49b3edfb445e	07775679-c3bf-4238-86e3-1f31267c648d
92fdc560-a622-4815-b002-49b3edfb445e	4a7fa928-fd13-4977-a427-47400f43b591
92fdc560-a622-4815-b002-49b3edfb445e	94644350-6cef-4f80-8776-2b9beb6d2973
d48306ec-ab59-468e-8ac2-014a7bdba0a3	94644350-6cef-4f80-8776-2b9beb6d2973
d48306ec-ab59-468e-8ac2-014a7bdba0a3	07775679-c3bf-4238-86e3-1f31267c648d
33413b36-db50-439e-ba5e-712f2cdcff2c	c39844ec-485c-41fe-a985-4491f04a0b6f
33413b36-db50-439e-ba5e-712f2cdcff2c	07775679-c3bf-4238-86e3-1f31267c648d
33413b36-db50-439e-ba5e-712f2cdcff2c	d9d44126-3811-4166-9343-796056374966
816462de-aa8e-41ad-b09f-9f40e5447c45	07775679-c3bf-4238-86e3-1f31267c648d
816462de-aa8e-41ad-b09f-9f40e5447c45	4a7fa928-fd13-4977-a427-47400f43b591
816462de-aa8e-41ad-b09f-9f40e5447c45	94644350-6cef-4f80-8776-2b9beb6d2973
3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	4a7fa928-fd13-4977-a427-47400f43b591
3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	94644350-6cef-4f80-8776-2b9beb6d2973
79b332cd-e1b9-4fbc-bf30-20ef8e3b8f4c	9adc830e-43fc-4dbb-b5d4-81fd46f573af
79b332cd-e1b9-4fbc-bf30-20ef8e3b8f4c	94644350-6cef-4f80-8776-2b9beb6d2973
f60b329d-bd11-49f6-99dc-c7dc5a46f0c9	9adc830e-43fc-4dbb-b5d4-81fd46f573af
f60b329d-bd11-49f6-99dc-c7dc5a46f0c9	c39844ec-485c-41fe-a985-4491f04a0b6f
3bd56754-102a-400e-a452-0b67c34f747c	07775679-c3bf-4238-86e3-1f31267c648d
3bd56754-102a-400e-a452-0b67c34f747c	d9d44126-3811-4166-9343-796056374966
183bb1cb-3d11-455d-87c6-133bfceba823	07775679-c3bf-4238-86e3-1f31267c648d
183bb1cb-3d11-455d-87c6-133bfceba823	d9d44126-3811-4166-9343-796056374966
fd6ccccf-dc67-4bd4-956b-3b314c7bc22a	07775679-c3bf-4238-86e3-1f31267c648d
fd6ccccf-dc67-4bd4-956b-3b314c7bc22a	d9d44126-3811-4166-9343-796056374966
cf4c4a2d-c533-401b-9ed0-da113b0f0afd	07775679-c3bf-4238-86e3-1f31267c648d
cf4c4a2d-c533-401b-9ed0-da113b0f0afd	d9d44126-3811-4166-9343-796056374966
cf4c4a2d-c533-401b-9ed0-da113b0f0afd	c39844ec-485c-41fe-a985-4491f04a0b6f
0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	d1a44d76-7cd7-40f5-bfe5-ab8d445a62ea
0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	4a7fa928-fd13-4977-a427-47400f43b591
b686decb-715b-4aec-9752-9f0ea7be1ed1	07775679-c3bf-4238-86e3-1f31267c648d
b686decb-715b-4aec-9752-9f0ea7be1ed1	d1a44d76-7cd7-40f5-bfe5-ab8d445a62ea
c28ed76f-6286-4744-a0c5-237a427f1c8d	07775679-c3bf-4238-86e3-1f31267c648d
c28ed76f-6286-4744-a0c5-237a427f1c8d	d9d44126-3811-4166-9343-796056374966
c28ed76f-6286-4744-a0c5-237a427f1c8d	c39844ec-485c-41fe-a985-4491f04a0b6f
1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	d9d44126-3811-4166-9343-796056374966
1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	4a7fa928-fd13-4977-a427-47400f43b591
f49538c2-57c9-4c70-91ba-922a9b2a7cdc	d9d44126-3811-4166-9343-796056374966
f49538c2-57c9-4c70-91ba-922a9b2a7cdc	d1a44d76-7cd7-40f5-bfe5-ab8d445a62ea
306a0398-0ba0-4665-93f4-2f72348bc52f	4a7fa928-fd13-4977-a427-47400f43b591
306a0398-0ba0-4665-93f4-2f72348bc52f	9adc830e-43fc-4dbb-b5d4-81fd46f573af
cda34e19-d0de-4996-9c7a-8e9aacc4753d	d9d44126-3811-4166-9343-796056374966
cda34e19-d0de-4996-9c7a-8e9aacc4753d	d1a44d76-7cd7-40f5-bfe5-ab8d445a62ea
083b7f00-28df-45bb-acfa-b51f806d6d71	4a7fa928-fd13-4977-a427-47400f43b591
083b7f00-28df-45bb-acfa-b51f806d6d71	9adc830e-43fc-4dbb-b5d4-81fd46f573af
083b7f00-28df-45bb-acfa-b51f806d6d71	94644350-6cef-4f80-8776-2b9beb6d2973
2b78b473-e498-4100-b278-4c3abcf75200	d9d44126-3811-4166-9343-796056374966
2b78b473-e498-4100-b278-4c3abcf75200	d1a44d76-7cd7-40f5-bfe5-ab8d445a62ea
32cecd54-f6ce-4281-b441-0a2a1e1ad697	4a7fa928-fd13-4977-a427-47400f43b591
a3a98f0d-362c-46ae-a190-e6e105d18bc0	07775679-c3bf-4238-86e3-1f31267c648d
a3a98f0d-362c-46ae-a190-e6e105d18bc0	d9d44126-3811-4166-9343-796056374966
a3a98f0d-362c-46ae-a190-e6e105d18bc0	c39844ec-485c-41fe-a985-4491f04a0b6f
e470de61-1c17-4195-88ee-a708a1b53bcf	d9d44126-3811-4166-9343-796056374966
e470de61-1c17-4195-88ee-a708a1b53bcf	d1a44d76-7cd7-40f5-bfe5-ab8d445a62ea
2868e707-bd8e-46d0-82b1-5e6c76974350	07775679-c3bf-4238-86e3-1f31267c648d
2868e707-bd8e-46d0-82b1-5e6c76974350	d9d44126-3811-4166-9343-796056374966
2868e707-bd8e-46d0-82b1-5e6c76974350	c39844ec-485c-41fe-a985-4491f04a0b6f
37e32304-ecb9-40a6-9483-086757e98f82	07775679-c3bf-4238-86e3-1f31267c648d
37e32304-ecb9-40a6-9483-086757e98f82	4a7fa928-fd13-4977-a427-47400f43b591
37e32304-ecb9-40a6-9483-086757e98f82	94644350-6cef-4f80-8776-2b9beb6d2973
349868fa-641c-4fc1-874a-37f9b0186b07	07775679-c3bf-4238-86e3-1f31267c648d
349868fa-641c-4fc1-874a-37f9b0186b07	d9d44126-3811-4166-9343-796056374966
6baa3d88-00d7-4723-9291-c7b8b4c17f58	07775679-c3bf-4238-86e3-1f31267c648d
6baa3d88-00d7-4723-9291-c7b8b4c17f58	c39844ec-485c-41fe-a985-4491f04a0b6f
6baa3d88-00d7-4723-9291-c7b8b4c17f58	94644350-6cef-4f80-8776-2b9beb6d2973
43c04808-8973-4ffe-8ed3-24835d6c7248	d9d44126-3811-4166-9343-796056374966
43c04808-8973-4ffe-8ed3-24835d6c7248	4a7fa928-fd13-4977-a427-47400f43b591
43c04808-8973-4ffe-8ed3-24835d6c7248	94644350-6cef-4f80-8776-2b9beb6d2973
5a4b9bd2-191f-4e23-bd2e-044aab22c28d	9adc830e-43fc-4dbb-b5d4-81fd46f573af
5a4b9bd2-191f-4e23-bd2e-044aab22c28d	94644350-6cef-4f80-8776-2b9beb6d2973
4c0e86ef-bda0-48f5-98f8-f54e8b740e7e	d9d44126-3811-4166-9343-796056374966
4c0e86ef-bda0-48f5-98f8-f54e8b740e7e	c39844ec-485c-41fe-a985-4491f04a0b6f
b99c47ef-8435-4032-b15d-e55c2d07c7c3	07775679-c3bf-4238-86e3-1f31267c648d
b99c47ef-8435-4032-b15d-e55c2d07c7c3	d9d44126-3811-4166-9343-796056374966
b99c47ef-8435-4032-b15d-e55c2d07c7c3	c39844ec-485c-41fe-a985-4491f04a0b6f
ac224dfe-548f-4915-8d91-1daa4d9b8aed	07775679-c3bf-4238-86e3-1f31267c648d
ac224dfe-548f-4915-8d91-1daa4d9b8aed	d9d44126-3811-4166-9343-796056374966
ac224dfe-548f-4915-8d91-1daa4d9b8aed	c39844ec-485c-41fe-a985-4491f04a0b6f
fa1072d9-659c-4d98-b570-298723fce909	07775679-c3bf-4238-86e3-1f31267c648d
fa1072d9-659c-4d98-b570-298723fce909	d9d44126-3811-4166-9343-796056374966
5b4927d9-c68b-4df4-9c83-500379d4a0d8	07775679-c3bf-4238-86e3-1f31267c648d
5b4927d9-c68b-4df4-9c83-500379d4a0d8	d9d44126-3811-4166-9343-796056374966
5b4927d9-c68b-4df4-9c83-500379d4a0d8	c39844ec-485c-41fe-a985-4491f04a0b6f
\.


--
-- TOC entry 5314 (class 0 OID 24992)
-- Dependencies: 243
-- Data for Name: notification; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.notification (id, user_id, meta, type, title, message, href, action_label, is_read, updated_at, created_at) FROM stdin;
\.


--
-- TOC entry 5309 (class 0 OID 24926)
-- Dependencies: 238
-- Data for Name: payment; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.payment (id, booking_id, method, amount, status, transaction_ref, created_at, reason, kind) FROM stdin;
\.


--
-- TOC entry 5315 (class 0 OID 25166)
-- Dependencies: 244
-- Data for Name: refresh_token; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.refresh_token (id, token, user_id, expires_at, revoked, created_at) FROM stdin;
f8faf2dc-10a6-4883-9f20-d897e6b3de13	0e2751464fa6a53982a634edb653db6f2d4ce51d667f2a73647bc66eb9c968d6	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-12 15:30:35.501+07	t	2026-09-12 15:30:35.514+07
bc074289-776e-45b3-893f-a6fb2ea062d2	19fa342eda07b7c91c843fd21fabf8c6348e283e2573431a5346d30fe94203b6	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-12 15:31:23.629+07	t	2026-09-12 15:31:23.629+07
ab88a952-fd90-41a8-ab27-d8fad67b1062	b20ea92c2725ad8ae3a155a88abd4be96b3bf7b024c26d80ae111ade8b0c4562	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-12 15:36:14.574+07	t	2026-09-12 15:36:14.574+07
3b9468a9-7ed9-417f-901d-848e6cd4f657	24ccb55446d3449d5bf3f770b8543f845f30f5bf2ff46195fbf3f19f4b8319ca	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-12 15:36:24.249+07	t	2026-09-12 15:36:24.25+07
cdc9edd8-fa52-4d73-8f94-c2a24a83732b	f2db675dee5ff58e224ab12e66ca2ea7c78687ee157f5472e34661dec67fb6aa	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-13 10:13:18.08+07	t	2026-09-13 10:13:18.094+07
b69b1517-b4ef-4170-bdec-b413bda1a4f1	14929176aa618fadc4e279229b100faf57973e822657293941d9dcd2d1a1f2b7	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-13 10:20:07.9+07	t	2026-09-13 10:20:07.901+07
5f5b2de2-3479-4473-9846-d054c7365d3d	f3c6d9b0826446ef4ec5dff501dba5698689bb848ff3ccaae298f81343c694f1	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-13 10:20:19.399+07	t	2026-09-13 10:20:19.4+07
4731fff7-f67c-4383-8b55-bcb333143e63	2c81c2c658a5156bb1685372a2ca9565921ff678d1f7545132c31e428ae1b441	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-14 01:51:30.185+07	t	2026-09-14 01:51:30.2+07
3ccb7973-53d8-4561-b4b7-f0cf013da742	00b3d1b4eb7d03bc3477adbbc486a1c51c7590d09388a63299a971db8cfc8ba5	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-14 01:52:28.407+07	t	2026-09-14 01:52:28.408+07
78ebcc66-ddfe-4009-aaa9-8b22ff26898f	f64e57ba10d754ede891d652ae99f02051d90753bfd8c5e6c50e0d92baf911e8	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-14 01:52:38.989+07	t	2026-09-14 01:52:38.989+07
7713f13e-2250-4d24-912f-407651faba5b	064d0ee96fbf4af8328b5116b2ac52f72599e73c1c91dbbbe0a87a7f6e0b28fe	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-14 01:52:57.041+07	t	2026-09-14 01:52:57.041+07
a1192c2b-f962-4285-9053-bab2434e6aa3	797a0567a412a6c90081ceb18b242dc7449c80a3c03dd7fb2b54d6993651f6fe	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-14 01:58:37.513+07	t	2026-09-14 01:58:37.513+07
bb29f77d-72dc-4629-b37b-d453a1c4f392	768621b7f655131394a46ab881eb7244bc1385b8ee1f63666a06423f6c117715	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-14 01:58:52.835+07	t	2026-09-14 01:58:52.835+07
3410f29b-3a1c-47a7-b5b7-a832858ced61	58483d4decdb7a053f15cf43d084753e7efb5290340d01390b32adeb7772f1c0	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-14 02:02:27.009+07	t	2026-09-14 02:02:27.009+07
31f912c3-d7b3-44db-b088-795b09227d01	9f7c13ac4309c1ca82e01b878385d28eaeb8eb246ed089e8cc69c81ba8a1e32d	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-16 08:36:07.418+07	t	2026-09-16 08:36:07.431+07
f3cb1912-4da7-4b82-8675-cc0304c7893b	0e4fa5ab96579f5ddf9fd83c353e5f8835110abffa8fa4104311fc85801bf358	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-16 08:36:51.698+07	t	2026-09-16 08:36:51.699+07
b80025e1-74d0-4781-82ff-06ae48486999	ecad968c63582e5d908cc20c5294f868e297dc025e0d422d011811de80c5e8d7	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-16 08:53:40.572+07	t	2026-09-16 08:53:40.572+07
c12b91a2-eb22-4770-a144-186b8444094f	db80c748d395c4a6ed709b966b068da7446986a230e7daf5a15ce989b2dd2339	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-16 08:53:47.608+07	t	2026-09-16 08:53:47.608+07
2c766e45-9b7e-438f-8872-c48b32f08564	642a024290520c223f0c13b7a41002ba6ef905b537bccb2dc1c164c995f8b3b0	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-16 08:54:13.613+07	t	2026-09-16 08:54:13.613+07
418864d3-7edd-482f-b555-b2de2bccde9d	0b70e67a4f28f45687c559198fb92b9f6bb6b748eaab6f4d06f4837c924abb46	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-16 08:55:07.802+07	t	2026-09-16 08:55:07.802+07
447d766f-9ec7-4099-b1ec-5eda39635ceb	0dd630df0af75bdb3ed120cc8b70b63ee77a51b8c4388d418c4de27a899e5fa8	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-16 08:55:14.581+07	t	2026-09-16 08:55:14.581+07
f0f3a9c9-f3e5-4ee6-af4d-3117fd44b0ab	ff88ab32530bfa14a3970d64e47b81eee541f37b53df61f46df63491eabb38a4	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-16 08:56:13.217+07	t	2026-09-16 08:56:13.217+07
f1e3b724-852c-412b-afee-f7f5afaba66f	c43f11df1eb37969039600a30f86d9c7007806a80c54dbd1cd3e1deed8ce7a70	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-16 08:59:17.174+07	t	2026-09-16 08:59:17.175+07
13deb0fa-dd37-4905-88b8-5d0564c950f2	a031b9ed954e44af3774b0c2f663095720633a1e2217d3b08105bc4820764fe8	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-17 09:14:19.089+07	t	2026-09-17 09:14:19.104+07
79c20e71-831e-4788-95ec-497aed4eb5a0	84887d9abc2f773020bc18ca382701ed381b10c9beb6c45066d3ed5b355d1d89	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-17 09:40:50.459+07	t	2026-09-17 09:40:50.459+07
6d63b394-95b8-4149-9210-43ccefa7fc20	81fcb626f3ca46255f164fe1d4af6198a7a95dd192932bd51e26d856aeac6122	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-17 10:02:27.842+07	t	2026-09-17 10:02:27.842+07
a927522f-c270-4540-bf2e-eeb4543f52da	a4eb865d14baa23149daff0c310986192a76bc70f11efcb9568282a29d49da1f	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-26 14:40:31.151+07	t	2026-09-26 14:40:31.184+07
9fb7bc48-4498-4743-ac22-b0f8ddd5fae7	313485b92e328e9f988c34df0983a399f14d7eb54cd7f935c0c6f92a4fbe9152	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-26 14:42:09.677+07	t	2026-09-26 14:42:09.677+07
d33b42ac-5003-47e5-a9a8-40d57487f34e	d357e8fe11c19fb6d6812180036e0f06691acaad0545e7d87a6c0600b2996681	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:05:51.532+07	t	2026-09-27 04:05:51.548+07
8792897c-4712-49c9-83a9-8b0b742dd6dd	3491b0c71751bf12b296a7238e0ee8bc03e094f2d73e618419e84517f24ac82a	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:08:15.753+07	t	2026-09-27 04:08:15.754+07
0f9c6653-37b1-4239-affc-342a421b5ea9	a0a724d4b8276cbe6fdacb6bea5673b7b88250f7aa6d3529a7b5ac3a0eba43cd	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:24:24.893+07	t	2026-09-27 04:24:24.894+07
76e6d870-3114-4e0a-bfcb-6f8e580e4e1d	216b1be5797f78f793a2f746b1ab97176f69eab95b1f8690cf1a5acb3bdd9d2c	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:24:27.6+07	t	2026-09-27 04:24:27.6+07
58e67bdc-770c-4de5-b26e-386590434e33	7d783e6b6f437ac84d578a80b78d38a251a649a89e8a8604c160fa757c57f627	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:24:41.717+07	t	2026-09-27 04:24:41.717+07
10e195ba-a4f5-478a-ac12-1120f698d0e5	fde0ae30e8447600786ed6d790a4f6cdef678f024b520e1d7ebafe093b8ffefe	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:24:48.156+07	t	2026-09-27 04:24:48.157+07
898a1090-557b-4c70-954e-da3a62d86fde	2de3fe714543021a2366750b5766daa7272fa55327630c99f523eb702ca5da2f	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:24:51.845+07	t	2026-09-27 04:24:51.846+07
3525f1b5-2240-4942-aad6-c21d473f603f	ecedf9464faa34cf40ce676fbc0783c482432c700e0ad4d4719df86c1413426b	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:24:55.9+07	t	2026-09-27 04:24:55.901+07
faf1e2ac-6c88-40ac-9154-a787a866f18c	f58f2285fe091787d62e219af3547bf71f8160a382c244830b7a99da095850ea	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:25:13.787+07	t	2026-09-27 04:25:13.787+07
74ef9772-f086-4137-938c-0b9f02dc6211	1bc8e6cb03a8b4edf4845540271b6ecd7d4f07b0b29f0884c43b53c61e299385	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:34:07.536+07	t	2026-09-27 04:34:07.536+07
7f4cfff3-55b6-43de-8594-91a69b375acd	6d18b87e82d1a4fbf2c32ccd55f318f9d231df31703530375eda4c2b31156643	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:41:26.278+07	t	2026-09-27 04:41:26.279+07
2646f19d-e034-4303-a28e-5684b1460b35	390889f643deb1abe13e287dfc3859aca3f5edb101cea74dbb017436037d43cd	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:47:34.883+07	t	2026-09-27 04:47:34.884+07
f775adf3-84ac-44e0-a499-ca86a4dc587a	4b6574a8a9b506fbf395225fdf0e2500a10bbf8ed49edce12fd23b2a0c0e81c0	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:47:35.471+07	t	2026-09-27 04:47:35.471+07
943c110f-beeb-4f7d-9903-edcc5f94f17d	f7ec95f8ddef78e87a6e79ba0de74c2f20dcd3f61fc51dac0df57a85fd062712	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:47:42.566+07	t	2026-09-27 04:47:42.566+07
edc43e57-1317-46ac-9e93-02c5c0996ddd	a44b3af1dad56431b342b5b06b78bce6f5d163f833e4039bef168b516e33bf7a	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:47:44.424+07	t	2026-09-27 04:47:44.424+07
dd960450-5f56-4c20-8c25-1338b6aa801a	f2102474824fa0d5b2a55fe9f7d6b1e7a1fe38c1ce3c91c5eb8cc257130a4b19	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:48:21.135+07	t	2026-09-27 04:48:21.135+07
e4f5343b-b742-4d05-acd7-9ac849659e2d	c5dfcb492ec7cd3c3f9cb6fc6bff3b904825b7b7448486439744c9a1ead0431b	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 05:08:56.182+07	t	2026-09-27 05:08:56.183+07
9b21a353-01cf-439e-aa88-5d8f6d568d2c	31ff50bc9bb99dc76f6ded045da3990187d637dd4d96f5359859bb7064718e3e	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 05:09:16.11+07	t	2026-09-27 05:09:16.11+07
3319dd53-f65d-456a-ac4c-fde1f40bdd08	8bdee47a4de9e98340126f8d565d6a1c0ccd0abddde5e7f2b13716539520bd38	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 05:16:04.217+07	t	2026-09-27 05:16:04.218+07
61f4d1a6-c073-4ae5-9f24-f1e7963135e5	7a8d954fda513d2b38ecc4bb5533598fc9f6d1b7b596402b45c484371eeecb52	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 05:18:44.222+07	t	2026-09-27 05:18:44.222+07
477c8422-86f7-4f7c-a40c-d8c52993e0ec	48066f603aa3d5b2ec5a4fe7f1f40a3e97eb51c6d86e29ff38e816c6a30dac52	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 05:32:52.784+07	t	2026-09-27 05:32:52.784+07
ca7de97d-6f10-47a7-a28e-9b05c13d4d14	7758ac801d64926aca9b5c87acf57544e6a88e16b099928e72da8b9511a3c740	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 05:33:03.515+07	t	2026-09-27 05:33:03.515+07
ee658b8a-371d-499f-97a6-d62f71ef4c73	82e4920af17d6d3a578cd14b9fed000ea436bfec3e3f834df256a3a799c83615	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 07:50:07.606+07	t	2026-09-27 07:50:07.61+07
04026340-a05a-4710-b60e-85c3fb45cd04	d7ea926b45f10907e7bcf2b249acd144b97bbc06f90b744743f2f3acf8852958	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 07:50:41.201+07	t	2026-09-27 07:50:41.201+07
c160e964-e1a5-4033-98b4-d382fe143dcf	ad50ece40beec531bdac393339ebb03f1557775687b46b9b0203ce7200b8c766	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 08:00:00.81+07	t	2026-09-27 08:00:00.81+07
b80c1737-e870-4a47-9122-8eb14b73276e	35cf26def9416b37ac515c0bf281f245dc3eec557492d3dd6e9a311ce923ccc7	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 08:09:39.929+07	t	2026-09-27 08:09:39.929+07
8c3decbc-dee7-4994-8dd1-434adb81d0cd	336ab9f056141de0ad929f188c1bc4abf843c58d52cd34bbe3719106ea7c9f99	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 08:10:23.328+07	t	2026-09-27 08:10:23.329+07
c6d7afbc-15e4-4b3f-ac1e-1aacad4bb1fa	48a8fb951ef1593251847a7ed76aeab44d214532d0b5604a22a5b3c5678d3594	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 08:22:10.102+07	t	2026-09-27 08:22:10.102+07
d4628be7-b467-4bfe-99e5-4fc4850a7ad5	df5171752b5ffc0cfa42072f119d5f989ddf4bd0e99d61dd404f0135f2f8ff77	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 08:43:07.837+07	t	2026-09-27 08:43:07.838+07
28d595d8-80c0-44b0-b715-44d859de4538	fdb7704087c4cf7b309ba4136f2dab5aff48f7c4f46a34015c891c3f6e4162de	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 08:44:33.102+07	t	2026-09-27 08:44:33.103+07
2a3b3846-732c-44df-8676-8cea60d59127	7c8ed9f991073f6865cdb577f4272f650c8c5bc39a59796423fa62d854471d00	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 08:59:06.817+07	t	2026-09-27 08:59:06.817+07
2283a8bd-7094-418d-8247-871bb051c585	5b8d0297af0ca82194802a86bf8f6b78c72b20df54d18abbe78cc10f8d0308c9	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 09:34:03.922+07	t	2026-09-27 09:34:03.929+07
3e752b01-0877-41e6-88bc-c972745ad335	e67a7ca2440d758646279764f2f210c6e3d1dcaadcf6198cd6d74aa501695bb0	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 09:34:41.151+07	t	2026-09-27 09:34:41.151+07
21958c7e-9ff7-4ec6-93ee-8686794b8d2a	af77585aa7ec99567c67c094992b0b77854a2a64a666e21a2396e0e5316d47fe	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 09:34:52.295+07	t	2026-09-27 09:34:52.295+07
dfe1993d-8dd5-4af6-a8f9-acd255de05ea	c9793b90330cb13ba44be798274220dcb773a252a2b4e6c7b4210b712de5672c	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 09:34:54.341+07	t	2026-09-27 09:34:54.341+07
9ea218e3-3b18-4c2c-a2de-5e5cb67e43b7	d82ecd3afd0150a98dc8cb8a6f223f95ced5f5ed8e2982bab9ef8f8196c5b4df	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 09:34:58.131+07	t	2026-09-27 09:34:58.132+07
a46ecfe7-1352-4974-915a-cb194e61face	0cca9f373b2069d6ddc91b7b77b021ee4a74941c1972e720aa53c0eae1cbb31f	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 13:01:58.973+07	t	2026-09-27 13:01:58.977+07
2598c7d2-e1c0-4333-955f-1991300a19c1	cc9ee7c07661ef9aeaa10be9b4e8b939f780d32e6c9eeacc7cb9679d13b03e1c	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 13:12:19.654+07	t	2026-09-27 13:12:19.654+07
6d76dce6-4d51-4c2a-800e-b466bc7cf7ef	46fe77c5180d502ae7503ee3134f66569b41dd51ba3c981c6ee6f6ea65534771	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 13:16:19.567+07	t	2026-09-27 13:16:19.567+07
378a2045-031e-43ff-9d9d-3c86f010aedd	0d2b2a8782fbba858e14dd16a9b7b8c96e47c94e136a6c6db7ab391be09989d7	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 13:23:49.699+07	t	2026-09-27 13:23:49.699+07
ba94e6b0-1d7e-4713-85a7-840c66e6a2c2	e0148dc8bde6c4bc333e6e8ed420ae9d507a03088c9d155d0396c031fc7d5ee0	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 13:25:50.952+07	t	2026-09-27 13:25:50.952+07
9cfcaa7d-dff9-4ed3-a70d-4fd8d0838fe9	fd7cbe09de634a4785cd1a08189b6982a827c14a17442945c0ccd4d35ab7f40d	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 13:26:22.557+07	t	2026-09-27 13:26:22.557+07
527b635f-152a-4102-b9bc-1f2891caba16	e059debe1c10c05d72122e3c7fe90134b9331840c36448c9b25b10d43873046e	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 15:21:38.955+07	t	2026-09-27 15:21:38.96+07
bf274c69-7733-4b8d-9326-ba0f70cae843	230d1a7dc402ac47a57177b3d2514e40490231a5d806ea7d2087fbd5eb600b22	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 15:31:01.525+07	t	2026-09-27 15:31:01.525+07
c1d7d9ae-16c6-4a48-9521-cdc9508109ab	410ec30f0435adfed08ef440d273caf1d11561d49af096d28c3f7e0f9140cd32	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 15:31:11.626+07	t	2026-09-27 15:31:11.627+07
4ea06cfb-6b7a-4956-8cbc-efee2a4164b4	3354cc88dff1b507106699ef094f6faaf6d5dffbe174ed08a396918d6a7caa18	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 15:36:31.136+07	t	2026-09-27 15:36:31.137+07
35d8ed3a-1e5b-4877-ad60-d60e6e6b77a9	35cd7c51a3b2ddf9734c9273c35eeef39f97a79046c7ddc05a3d9cf972c0ceda	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 15:38:45.809+07	t	2026-09-27 15:38:45.809+07
5760ac5d-82db-4bdb-acc6-8b71bfd42b35	5c7cd29070850d954b30ac21f492961e28e6617a65345ff208c0347e1bdcf95e	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 15:39:04.192+07	t	2026-09-27 15:39:04.192+07
811b15e6-6756-4802-a6d2-1adad3d3b81c	441e3f4b306e3a2a69fd1f0cde542a931ebfe4d2ccb273827e25d87b0f5d2484	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 15:45:48.164+07	t	2026-09-27 15:45:48.164+07
de4be22e-63c9-478b-88c2-0b0f7fb0ab04	6024f6624fd21fff1d766376ab63023237c378922c5c3ebd9a0e7744c335c7a4	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 15:47:22.01+07	t	2026-09-27 15:47:22.01+07
67d3abe1-1455-4920-a435-3439bacb84ee	27ce9ebf5314a6d9dd3c1650b3dbc7525e727af9a83b2ca1561716232b5fa0b9	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 15:47:56.931+07	t	2026-09-27 15:47:56.931+07
07082c3d-c9de-4868-b586-3b2933be6c32	2948acfdd62b6b98727d87d3e2fd7949affde977d63780b4005870908c155010	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 16:06:09.03+07	t	2026-09-27 16:06:09.03+07
b796ae4a-4eb3-4952-8822-f19f1184befe	70e6508588de1c99d4554689371e62aa91b13ec8bbfe870fb7e9f7011a2697da	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 16:07:38.475+07	t	2026-09-27 16:07:38.476+07
cb5c3db7-b597-4ffa-8f7d-c01cca741d2a	bded06ec8f0de313b48f5392b63c6fd3fdffc4fa94a732a84eb1c9d423b45779	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 16:08:54.365+07	t	2026-09-27 16:08:54.366+07
d5117319-3cc2-4424-85c2-1835eba4723d	dbf98be2d8bfb6beebcae1a5765d4014adf7d004b5cc19bde5fad6725cc78fbb	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 16:11:45.917+07	t	2026-09-27 16:11:45.918+07
5978e200-9274-45df-abe7-799cf0a4dbf4	49f4df266b483705ca6c78f40d9a5ab10bf3349d07a2078be77e0767363295f0	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 16:11:54.668+07	t	2026-09-27 16:11:54.668+07
a9e64c8b-ae90-47ff-b361-9ba28b44b1d8	ea152193cce85f09be2a282cda9e51d1d3477d84d8640da4f85ae91a73cc345d	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 16:12:20.148+07	t	2026-09-27 16:12:20.149+07
0bb67c7c-fd52-4481-bad3-2be6a3d2959b	8f46a4b5f5cd94cae38ccca15e18fbb8cf29890067b0461aa3cca7fc544bb8ed	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 01:54:47.064+07	t	2026-09-28 01:54:47.067+07
52744910-8502-4ca0-80f1-2084c6738c12	88dffb5a4c7d7f43aa311fef6bb63394b1952593b05c7311df88039c62e68603	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 01:54:49.76+07	t	2026-09-28 01:54:49.761+07
d07d400d-5846-45f5-902f-e90332ff781f	8ad69acaab81ae10afee8f96991b36bcf50ac447d9d6bd10e3ad62202490470b	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 02:12:42.014+07	t	2026-09-28 02:12:42.016+07
1d81b822-72e2-4c16-849d-ffddc2a88d2b	d9bb168ba0734f5bea3ada818b7906cdcfb798374176af8d72662ed9489be1d4	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 02:13:02.876+07	t	2026-09-28 02:13:02.876+07
44a54825-f85a-4b19-879c-e4e2508ce40c	1399ed2163ef066b1bb0d126d2c1918addebec2d7de483b2dd39fee0e17dad42	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 02:20:48.831+07	t	2026-09-28 02:20:48.831+07
81c033af-9ed4-4d81-b48a-e2240b832afc	36a77399760c78fc8434970406e8088d90f59a3cd476b7e462d0433f66fa27e2	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 02:20:57.924+07	t	2026-09-28 02:20:57.924+07
83ad4cc5-660a-4ae6-b3e5-d55faf92f534	492f8706e88355cc87c79d66f832de3d639c69b51dcbb7ddcf07c367c2d6a5c5	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 02:20:58.111+07	t	2026-09-28 02:20:58.112+07
300a334f-45ea-4316-8d42-9ad5792b64d6	fbff71897743db3fe14038128ed6aaad6aa5ecf487da0a1619078d00530d2c00	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 02:25:00.173+07	t	2026-09-28 02:25:00.174+07
bc090190-efa4-4423-a408-911e2974ba5f	6adf47d782a252efed164e57021fc800eb36569abc14d090a601cfb87141a3c4	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 02:36:34.473+07	t	2026-09-28 02:36:34.473+07
0a53f750-8e33-4f10-8c83-34cfaccd0aec	040dc55b8a4d593bcfe055a00e1364ee9a5718b514872770ff050dbea86f5d1e	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 02:36:34.777+07	t	2026-09-28 02:36:34.777+07
779cfb2f-7c9c-4f12-9845-9a1a6a1066ff	602ebf0cd913a9187dbe594d2d1f9fa7fdc92657dbcdf72128fd1ec285f9bfe3	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 02:40:53.627+07	t	2026-09-28 02:40:53.627+07
c5576f6c-dae0-490e-a803-b15b0965b3ed	35179c0a8a01ac28fd9acd835a0f5dbcfe4683d1315c3ae11ceaa8ed268ff195	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 02:43:09.96+07	t	2026-09-28 02:43:09.96+07
772d3969-f589-4170-999e-659e937287e3	97eb9a6167f75c8c6e25929eb2ac87d53ca34d83daf2264c5a0efbca4c9c6bbb	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 02:43:13.518+07	t	2026-09-28 02:43:13.519+07
dea9af4d-e748-4971-914d-f6ae894c794c	a32327194f554aeebfd121c1dcd41cc08cca27c9104e9f9140d7711dd966c772	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 02:43:18.164+07	t	2026-09-28 02:43:18.164+07
c27bc80f-6582-4a13-99d5-997cce538809	9ef628f5a98eb05b8d63e2f2ec9417ff089198cc96190cf37bf4e1031fe3d7a4	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-28 02:57:40.585+07	t	2026-09-28 02:57:40.585+07
544a843a-a117-4dd2-8ec1-40174fc4c988	6afb2721763b69e77c2fd612b2605d11e92c42aebfd47875c926d48b98d99041	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-30 09:30:01.565+07	t	2026-09-30 09:30:01.569+07
d37351cd-01ea-41e2-9a36-8549b4a4248e	15981814910d85dd225e8a6fca50ada1373231c90d52731de463b472e784f522	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-30 09:39:04.726+07	t	2026-09-30 09:39:04.726+07
599f0e22-a818-4719-9243-76f673346a13	70b3487b9b9674a8b7a3f8853a33481924a4fec238ed93ec45a33a344c814071	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-31 08:19:51.657+07	t	2026-10-01 08:19:51.661+07
42b0689e-512b-4039-be57-dec708626dbb	eb921c64b8312f176816f0e94f96ab81873fe2653b69bf4e79cb973e7225c02c	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-31 08:19:55.389+07	t	2026-10-01 08:19:55.389+07
3edb3219-3b3f-4c41-acc1-f5022d497e19	63d459eb2deeba347d30b8d37229e71ffda81b53c7f3c16631ea691817de4ee1	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-31 08:20:55.247+07	t	2026-10-01 08:20:55.247+07
2ce2084d-9b69-4d61-bde8-4bfd3402297e	7da763a19be7bc6cd022ad4557ea27e1238f5ca71c2042615abca35d8f5deae7	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-31 09:15:35.421+07	t	2026-10-01 09:15:35.421+07
75c1a3c1-22a5-4949-95e2-661167ad07b2	3a4c1bdea35deb758b455318db2acb9b4e0de391564b3a5d57fae7421185e058	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-03 09:17:12.268+07	t	2026-10-04 09:17:12.275+07
e13b5d32-a88f-4ad4-8ca8-7930898bc36a	68ea806cf139a9d79bb036aee02e5d2b0bb901656ef2deec2f30558991820dad	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-03 09:18:47.501+07	t	2026-10-04 09:18:47.501+07
362ecb8c-9e5a-433a-9079-b0d980167c7e	32e60b5f3e19d542a19f30a9c7b4bde674e842592fb48b4c6272b92d81433c51	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-03 09:20:02.114+07	t	2026-10-04 09:20:02.114+07
3ab951ce-1648-4c67-86ce-2d250a206548	b394d100ed0bee2aa16ee2dc20179f5bf3002d74433af1355e4b5216ce86cb94	14afecd0-904e-4d94-a452-228dcee00871	2026-11-04 04:46:50.203+07	f	2026-10-05 04:46:50.206+07
017bf3fc-5114-464e-a932-d6e5f12fee85	3c0926a56a3dab34a2ba8dd16d7055fb5ac78a5b007db3acb2513622c4502498	a57fcf00-1eea-4a5d-bf93-23f93412267c	2026-11-04 04:46:50.323+07	f	2026-10-05 04:46:50.323+07
2e2cccee-7ee2-4fa1-83c4-e7c64c1de9cb	91c986c1d0f90f351280b087eb635c60264c5bbe5fe034473fcded73eedafcb0	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-05 09:49:46.382+07	t	2026-10-06 09:49:46.4+07
674f517d-1d01-4e50-9302-c7bc12d82d6b	adc8a0b1b721e5b6a2b9c89aa5af20889049a0201e52fc0efc63993d0c98070e	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-05 10:17:15.63+07	t	2026-10-06 10:17:15.631+07
2c3e0f3f-0008-45a8-abae-9836d50738bd	fd15f3ba0d7263a9c85669a5222b3f2a21c2f74d9d761a448be4e8e890550485	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-05 10:20:55.351+07	t	2026-10-06 10:20:55.351+07
f461bbe0-7e24-421e-8b13-29562bd191a2	82f4af97dfc7a366576961dbc98c6f39b93fe1adc645461ffde79fe2a6cf15ff	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-05 14:23:25.161+07	t	2026-10-06 14:23:25.161+07
8acbba7f-7833-497a-a1a0-d4c872d177b6	764f2d0d233e2997c0347675cedc93bf8835879edabb26bfc16010256d320345	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-05 14:37:39.503+07	t	2026-10-06 14:37:39.51+07
b5081b4b-237b-42fb-a2a9-e8ce30d01f0c	3ee610dc78cc5e14b89f9dbdb5a7b13ccc7eff746d2b8dc9ddd0edf10a5acd4c	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-05 14:46:27.864+07	t	2026-10-06 14:46:27.87+07
f47001e2-d1d7-4c60-9942-0eadee1504c8	102283183b6e7dd91130239212353f1804205cff3b34112888236b24cf942ff3	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-05 14:57:49.401+07	t	2026-10-06 14:57:49.401+07
aa935877-9623-4934-8e4a-e42e02200d6d	6b3ca47cc615c5f0b8b75cf12604c639ecd5752abc5508934793f68a08ce8006	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-05 14:59:14.732+07	t	2026-10-06 14:59:14.732+07
fe6bdbda-776f-4683-ac6e-a6b49d2a1cf3	07e954e5f7fc0e691da5f9a367c3ce184e0c1a27d39712c5d94dbeee9f23babe	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-05 14:59:23.057+07	t	2026-10-06 14:59:23.057+07
09316ca3-05c7-4d29-8d01-1ed0557af060	a1151030e99b5622d0b3f44db38096c44ea8d717fe73e059e3f8c1a858e05b7a	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-05 15:00:32.011+07	t	2026-10-06 15:00:32.011+07
e51dcfd9-09b7-4a36-8fba-6cf4e201145c	1206f329a6c1ff175bff5b907123b084d035fe3513d7cd8bdec2389eaf876253	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-05 15:29:31.707+07	t	2026-10-06 15:29:31.712+07
5c6d2caa-e5f1-4410-9737-8cc8563e3ef0	e36a065382379ace337e0ecd1e9c0ace0aa55739c44cc8ba8561d24f6113ffc2	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 09:16:47.497+07	t	2026-10-07 09:16:47.501+07
605d683f-03d9-415b-92dc-d2fac428d052	e032623a5ce2911f6485a9c23a30086bfe217e65242d9e76e7bb0cb7f15c6f3e	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 09:17:03.933+07	t	2026-10-07 09:17:03.938+07
5d11a164-1a6c-409a-b1e8-a5dde2ec28a9	b0b17401a661937544cf170d50cd8d71312ab5f7d8e5d9576d088f098b26cf60	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 09:17:08.075+07	t	2026-10-07 09:17:08.077+07
c1107a25-e619-46fd-a519-6f2fdb0e2653	98cd920de9a64c86fdb57aef4143900e1ea1f07e5c1c2f3132a8434acb28d3ab	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 09:17:12.363+07	t	2026-10-07 09:17:12.365+07
6e17e97b-0148-495a-8974-b8bfdf36b8d3	53b3a6069ca962f79d3e9fefc192015e9beda682bb95e8bc4c5ef1088ecc4ed1	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 09:21:44.804+07	t	2026-10-07 09:21:44.806+07
77e84247-c33e-400b-b302-d8007f9e634a	e12444df8db9b78cbe6c66f29dba47761165a2df35c52fb56ce3c27a69922e20	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 09:45:03.614+07	t	2026-10-07 09:45:03.617+07
bf878d57-7c38-4330-b719-2873a908ddc1	1eeee5eeb8bd45f29074da574d79eaab65597e720f7407c4d6b7c78bedffddfb	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 09:45:08.748+07	t	2026-10-07 09:45:08.75+07
e84783b6-219a-4d11-8b24-d64cf63bc47f	9cf618f7e0ded78936d40ac41829632b509874d2685a2cca627e83f4d79ac88e	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 10:10:39.993+07	t	2026-10-07 10:10:39.995+07
e2fd44a7-4be7-4edf-97df-1b50df5cc366	9146c0aa7ab86e166ff05f9cd85039b46dd085283d1a28f22371b81c9cc71cf1	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 10:10:41.614+07	t	2026-10-07 10:10:41.616+07
f02c3ba8-3611-4e47-83d1-eb6422edfd2f	554218c5a05ac5764b08d9caa24bcffa81ed358e53f5fa612db862ee9e134768	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 10:10:54+07	t	2026-10-07 10:10:54.003+07
3eae2967-5858-49b0-a26c-a8372c98cd16	58be0b6bbfffa001784540587fc3043ade5e85c91df30350548a6f6acc558da7	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-03 09:27:43.027+07	t	2026-10-04 09:27:43.027+07
94a98b11-6a50-4709-995a-281f64120d45	e0e84ea491635969aae32ede84e59eee6b7b707adc01cd9ed98a19ebd562e85b	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 14:21:49.217+07	t	2026-10-07 14:21:49.23+07
0e1465e8-1b02-45fa-b74c-8053d94673a6	6b1c41d3875d575904da0eddd52e0a747266af14b8d1085c8c47d52ff5a5b2c0	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 15:13:32.69+07	t	2026-10-07 15:13:32.699+07
fa800ba7-c60d-49b0-9480-0f73145052fc	c31855543aa0ba7687ad9a98565aeb06379ec57571c5c3d20bda8b48c7830d3e	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 15:23:34.934+07	t	2026-10-07 15:23:34.937+07
4453d9bf-1377-4e3b-99cb-c841e7a93575	2a550eda09a139c376532a29f68cdac1662f9b49faca08b30b0d907c86e32368	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 15:23:47.234+07	t	2026-10-07 15:23:47.237+07
9eb59f8c-4915-4532-9b92-c9cf1a4c6dc8	9e2e2652241f0e6f685abe592026fa00cbb5ddf9e7bf353e35b3bf6151964bcf	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 15:24:01.986+07	t	2026-10-07 15:24:01.989+07
96de9a5a-3a9d-4445-b004-e10e7d023862	268d7bd40493b2afa88c81f513052b2dfe403d0863e95b8752c10ce489d5773d	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 15:24:08.864+07	t	2026-10-07 15:24:08.866+07
2b0fb1a3-e4de-48f8-8faf-ab54bde590da	c620d59c8a2302cbcc17f2151f0bc9d70f63d30a1f217f2adf97f311cca38b4c	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 15:24:19.132+07	t	2026-10-07 15:24:19.134+07
f12a1b71-5378-4e4b-ac93-ea55b5225dba	e166e89035d4bdce3812bd63503da17098dcbb3a93f0eeb9742ec2b7df9ff96f	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 15:27:09.617+07	t	2026-10-07 15:27:09.621+07
abf152b8-1ff3-4a41-9873-3c7826aa76fa	4347e5edbcd7ecec86c43d012def3692f7a8ce8ba48a6f5a7d2e1b05e4476f85	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 15:27:22.791+07	t	2026-10-07 15:27:22.793+07
330366d0-f449-435d-b334-a27dbf48e6e8	3233d5e5177b9b9601e7a72b09997448a8be75bd0a270c7d89cfe9bd240ad08c	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 15:28:21.422+07	t	2026-10-07 15:28:21.424+07
a4693bf3-9f14-40dc-819d-26e108837870	767f5b05fc7d23d88e4383e783401e1a61f04a8473faa8d132e91ad6f4fb73c8	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 15:31:19.883+07	t	2026-10-07 15:31:19.887+07
75e410e0-a7ef-488c-8668-c70f2a03c4c0	8c57f053f5cd20d4ac5bf59d8666f638fbc7f550489476d5795ac7527d24b341	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-07 04:32:04.902+07	t	2026-10-08 04:32:04.93+07
4f1daf53-b099-40c8-9f23-8611f4a0029e	33dcce671cefe03b81ce905eca5fdbe653bd21c3c63203d1f55df22604495ac1	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-07 04:39:12.525+07	t	2026-10-08 04:39:12.547+07
97767d91-9458-41f8-b68a-f6d3aad0bc60	bae42125808fd76e254243db6dd089db1483e462375be8744d800761fa230e78	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-07 04:39:27.643+07	t	2026-10-08 04:39:27.645+07
e9ba454f-c684-430f-8ce7-813698b589f7	0cdc10d6d26c10681d9c0bcdcc1129031421ce4f05bcc1b8747b94ac5ea0e933	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-07 04:41:14.348+07	t	2026-10-08 04:41:14.351+07
cef99bcc-12d7-41a6-9e0a-b1193fcd9a64	cfea1150b0d570b29d232525af037ce95f6dc262c461cfc3a334e6d19d15438c	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-07 04:41:15.744+07	t	2026-10-08 04:41:15.746+07
4da17c65-e049-4405-8364-a10d731268b8	908c01849e1cd30c1113a1ab1ab8a2d246a8f07d57f319d83c1cbc7460f29497	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-07 04:41:16.936+07	t	2026-10-08 04:41:16.938+07
3f76c862-8aef-4968-b92f-96a37682c003	91b5c016dcb91ba5fca4a025fdbcb4b800406593897b75e2dbe7474b1dfe5256	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-07 04:41:23.429+07	t	2026-10-08 04:41:23.431+07
5c03e695-18ef-47fb-ac2e-ca5a3fcc210e	15e46650a9c3687f37eb2e43c65713a9c569d086bb56374d6577ef929a0c5fd4	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-07 04:41:24.935+07	t	2026-10-08 04:41:24.937+07
8abe4b2e-c9f6-43f9-8f89-5b4e2f635971	ef6ddd1b660afe7ac17791746949c5ac8af619fe048b4207bf59534c02278866	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-07 05:41:34.839+07	t	2026-10-08 05:41:34.843+07
647bd586-0fb4-48e7-be6c-bbc29c875045	f844b79074ea02675bc1b31ff78a1b108999f675e5903c5a3c8ace201d583d59	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-12 15:38:49.186+07	t	2026-09-12 15:38:49.205+07
07bec47c-c988-4e72-88e3-d16f0fe0a2f2	015f3cca8bd242610a3265de66bceabec2cb09da14bb74d731f63de5fa0f2230	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-13 10:20:23.201+07	t	2026-09-13 10:20:23.201+07
7275a58c-ca00-4c54-9189-75eb194b7312	10763b6232488f3074cf4bd68840bfea547715586ae2c0e6d212d4880de259f2	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-14 02:04:43.085+07	t	2026-09-14 02:04:43.085+07
8579c555-c703-4133-8c56-2d9ecf8c3f1c	e8f1fc808be3f004718f924c8331a5fcb384025742bb61915c157ac05e9d920d	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-16 09:06:45.389+07	t	2026-09-16 09:06:45.39+07
a8639545-c62b-4f40-bf11-318cab39fc42	f32d47c518c6d314c1456b4cf8b42ce92808c8c4ba0e96dcf74884d53a2ef561	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-16 10:12:41.577+07	t	2026-09-16 10:12:41.581+07
23a88642-f931-4e99-8ad8-7f633c9c8cbb	978d6e9a388da2c41f444093ac3c0c63933344ec6c22539616031dd15ee38ec5	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-17 09:41:40.78+07	t	2026-09-17 09:41:40.781+07
44a021c4-65a1-4b75-b36a-8c4201fe7f04	4f2c58fd9ec4e85ea29fbee433f846eba412533d19560abb3788edcee130fb82	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 15:33:04.037+07	t	2026-10-07 15:33:04.038+07
f6d17578-0f55-42cc-85d6-901bec76f2ac	c9a9913c2c15a0ed5ea315cb2a825fe7ce1a6a00073778c3d8ed605907f88d48	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-08 04:14:01.718+07	t	2026-10-09 04:14:01.781+07
6a3ef8e5-a178-4a12-940c-3d87f78a3a74	abb0d205d638067c9b7d083648823dd28263f0cfae212d1e7d7d547639772c0c	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-17 10:04:54.506+07	t	2026-09-17 10:04:54.506+07
fec705fb-2242-4a68-901c-9a59292cfb53	2b057f31d1498cb4c08ae75fae4a351cf200686260720828eec70c86dcb40754	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-22 15:42:07.622+07	t	2026-09-22 15:42:07.628+07
8ce6834d-d811-4d58-beaa-34c423f02917	1a89467c9997296f6b2cb81dda4a70e98d24e27112ca7c81abd11f23990a777f	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-26 09:12:57.739+07	t	2026-09-26 09:12:57.754+07
7d7bfe5e-d034-401f-95d4-12b0efdac767	3248a9d7b7d7967373d8ceac9e6a9cd67254d75efdae9e156e0d103bb0b01faf	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 04:05:51.551+07	t	2026-09-27 04:05:51.552+07
2ba41566-890d-4bcf-b2b5-2b390eda07d4	3c4c2795a65fba03ee1b8abd310260940f1f967fc30ed4c941ebe80e840585cf	0532e415-d82b-4cc9-9575-3164a62b9134	2026-10-27 07:52:55.127+07	t	2026-09-27 07:52:55.127+07
ac973167-8847-4da6-8075-9988968e2295	31b06335340ecdbe29fd26be9d3b0e5fce64ee8eda00e07d2bbe2ec8ca1b3e98	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-05 14:23:25.154+07	t	2026-10-06 14:23:25.158+07
caf2f578-aae0-4b17-a71f-2ee87b1eb78e	d21ea5d02008a324176295bbba0ba90b8ec9f4db7cee06e86b7fb3f6beff01a8	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-05 15:36:18.937+07	t	2026-10-06 15:36:18.937+07
2579f68b-3469-4725-bb5f-71b10ab99a3b	ea78151f0d50f23f711328b014964de3c7227b3df98e233a9569abb215b41fda	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 09:43:47.093+07	t	2026-10-07 09:43:47.093+07
f3c9ea8b-6fbd-43fa-af39-a8d1ef1eabbd	a70625671f0e570c0a0b1d605d48a9cbffb4b85a4bb1a5f274d35c7da332b4c4	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 09:44:40.098+07	t	2026-10-07 09:44:40.098+07
b652341a-990d-48a7-b7c8-d7b799b50d3d	70d14e93f672f5bc81a36365e5c3e96b5f3bae94316638c98e6ca388ced4986e	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 09:51:43.724+07	t	2026-10-07 09:51:43.724+07
25cb8508-e92a-40bb-8562-6948c8e6a2ed	d4bb1024d944f791708683946bc7e037af4c581b04ee707478a8b9f9a4ef659d	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-06 09:52:35.975+07	t	2026-10-07 09:52:35.975+07
e2df60a6-5b97-4ce3-8bb8-41557e10d2d6	838e0873c6543cfb01274356e5d11c6b81aea2befe7c3883c3c56eb8d839247e	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-08 04:14:35.32+07	t	2026-10-09 04:14:35.322+07
f5e63051-5712-4e80-b696-7bc1427014b9	36b2ea7a8fb46e04630e693d1c5a2f94d3ab19e1fc3153919351aa0ae93985e2	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-09 07:32:48.632+07	t	2026-10-10 07:32:48.653+07
c55ae5f1-22a6-4513-9cfc-5ec1545e99ab	f9b9d3f4225f226123840193b06e3aa51ab682ff243859a86d5deb135f94e779	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-09 07:32:50.036+07	t	2026-10-10 07:32:50.037+07
397d595a-5857-49f2-a246-f1ddbb55c29a	9aba927f37fd24bf922f78355840c3c09f1099dc6cd780a97126ee197fa3cf54	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-09 09:43:03.259+07	t	2026-10-10 09:43:03.278+07
03fcea8e-2859-4f8e-895c-670806844afd	8ea4300f806e5545b0e077b723c0ae56dde2a45976d81d5c3a5b854aad6ae313	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-09 09:43:11.463+07	t	2026-10-10 09:43:11.467+07
93d19adc-de4e-4f57-9727-c8866b77fc94	23718960d0e4e1710a9eb4fe4326444d131a026ec4333703fe092a9e5ad5432f	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-10 05:54:46.855+07	t	2026-10-11 05:54:46.892+07
b4e35407-a42b-4f74-bff9-a0b4651948bf	8d724d49f845baeafca2ef972bd9f7bfcb9084fc8f9c82275a3fafec4a988b68	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-10 05:54:49.116+07	t	2026-10-11 05:54:49.117+07
ba481ea2-db83-4819-8bbe-d7b478848404	c9bc5e3cd06cf5061383b55a1dcc42a2d2654d08aa58e04b7066c6b220386358	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-10 05:55:05.685+07	t	2026-10-11 05:55:05.686+07
a710eb3e-bd01-4051-90b1-aa8a0b7873f4	4a6245b0f35823c29b273b55f276215888fdf953cada276cbe80e9201a15cf37	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-10 05:55:22.044+07	t	2026-10-11 05:55:22.046+07
1db5db67-30af-45eb-b0cc-b676638eb032	618460de6d4250f80344d7310010f2673d314ac8918625477e102e7551de8ef1	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-10 05:55:36.976+07	t	2026-10-11 05:55:36.978+07
95586976-e245-4eae-9911-9a185bdc1760	324b1a09e888dfde34c0f8b0f5a28675f8033d3e1be06a2fec77f2794d8ad4fe	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-10 05:55:49.28+07	t	2026-10-11 05:55:49.282+07
aba11048-e8b7-4125-919a-80aba1910fbd	356a98d804eb4521fe450880c5ee0cef2766add8f7510baf6922194910520e90	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-10 05:57:19.443+07	t	2026-10-11 05:57:19.446+07
f68370ea-d1e0-47c0-b9ef-7827bb38bde1	bcde48e818f5f8be815d052219fd7caccdb2a95253ea6a0f12e552dd9012dde6	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-10 05:57:41.912+07	t	2026-10-11 05:57:41.915+07
78cd02f5-e961-46ba-b2aa-c6eb95be89f6	925dc7844de06da1e2c73fa4516e1c2b935933a76376044480880a90c4f1766a	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 02:24:00.804+07	t	2026-10-12 02:24:00.825+07
a2854ad3-8ed0-44ad-aef3-a669145f6a63	84ccd12d1bf4339515e67834e17312cb25ddaebb1a7f1a25bea6f46d59384857	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 02:24:04.171+07	t	2026-10-12 02:24:04.172+07
4d767a68-a2a3-48d1-a32a-4959d27beb19	2ee91e96caa81a08a90b0d3031953dbbd1d3bb767048fa69163c0b0a08f24965	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 02:24:16.316+07	t	2026-10-12 02:24:16.318+07
3d961e16-d216-4bf0-91d8-d8d680b049d3	fc27c68141c390ad282f2f3266aa5bd2cbd3d7054d0a121a287e5876fcd4a2da	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 02:24:54.78+07	t	2026-10-12 02:24:54.783+07
368d1b3d-8b8c-458c-93a6-3aca16722812	abdda40451612702edb155587e57a43d825843b7cf055e2c0f5663ce1f29b399	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 03:27:37.738+07	t	2026-10-12 03:27:37.74+07
b8c7c2ed-c8e2-46e5-85f5-c4d425abe0b2	487494a6348ea09739ab0db3b5f3b52e78558dde5dbc86b0ee983cf8141dd332	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 03:28:46.787+07	t	2026-10-12 03:28:46.79+07
b56c2eb4-6201-4bd5-9df1-0418b1975e7f	3015d970b388b325035baef8b11f504f6d5145ece86c0aa9749239e44ae40e83	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 03:29:23.827+07	t	2026-10-12 03:29:23.829+07
c5d215fd-dc32-4f53-8ff8-8aee596195b5	e689d14388f7ca566564a91abdb90c759a96880205d873a1beed41685a4ca44d	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 03:36:10.647+07	t	2026-10-12 03:36:10.65+07
c627a462-8a48-407f-877d-c7ceeb22193e	c83250221e7b631c862f6b8c30da9255ecc4fc2086166a4c9eb26db4fb9f773e	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 03:36:30.668+07	t	2026-10-12 03:36:30.671+07
7f9062df-d494-43f9-a79e-accfaa576393	9b0bf1d0aad49d7b4c59e76b0abfdd8b3accac9ed5205957259eeba801247c75	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 03:38:49.827+07	t	2026-10-12 03:38:49.83+07
d1934d5e-2f5f-488b-9a02-c13ca75ccc39	651301a0dd5849176f4be36d0bc5111566fff6b1619a7fe0b0658bb13b82d40d	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 03:46:45.832+07	t	2026-10-12 03:46:45.833+07
2dd8d0ae-3110-4765-9f7b-9eb4bbc7eebc	690fe3a0c9fa3fd3e8cc321ffeacccec99601efe3ccaff41c837c2c558245fe4	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 03:53:12.007+07	t	2026-10-12 03:53:12.011+07
79885256-7859-483a-a823-4294d007aa40	9a324b847bee5e764a18709d83bd416ebce6cfb9e5ebce797b3a658b60856136	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 03:53:26.231+07	t	2026-10-12 03:53:26.235+07
e147cf84-7b19-4cc3-a1b8-5770edd58680	9a5ebdf71ff3a7553d8c5b4529310a6be870707439d4c682f4e8c00e04101b2c	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 03:59:13.355+07	t	2026-10-12 03:59:13.358+07
9a98e41a-44b2-495a-bb23-4c3c3545f3ee	0f88d2f37e67b4ff4a50e5f0bb7816de4608b75c6df0d43f2c552975bf61cac0	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 04:06:12.766+07	t	2026-10-12 04:06:12.79+07
38e41f9b-bb67-4046-8eee-f2a637f28726	feda808b62594a457c6ccebcf389f987b158b939c81a6bf19ff462e0d51f2709	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 03:39:47.032+07	t	2026-10-12 03:39:47.034+07
0a8c1b58-9d09-43be-a5a1-3455f0a7cf62	735210f432e4c4b3f87315175a2b5e4640fc49e62ae98fe6c4c35cc3c65d2d8e	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 04:10:27.285+07	t	2026-10-12 04:10:27.288+07
6dafeff3-871c-4d9a-942c-be95b0b5d5d0	3dca480320efc094119c1718850bbedcf3f1ef49ddfd26bb53ca09cc52002135	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 04:24:26.187+07	t	2026-10-12 04:24:26.19+07
f313e2da-000f-43b6-a662-8819c653dbac	33cee63d5ca8e98d91e4a79350aa00eb8b03532f833147e6b8d7089cc8ea500c	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 04:39:25.195+07	t	2026-10-12 04:39:25.199+07
b83a366d-34ac-453b-951b-c3d73f5195a5	c1bdcd59e88b13450b857184d35f098f3bdc57771c499e0f0e1859b8c1032a1b	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 04:40:52.629+07	t	2026-10-12 04:40:52.633+07
80ccf435-46a6-410e-9206-9cf42843edbf	832a7f0f92481e2fa7cb46557f868c5c7e2d0684e44702546511eafb73b26fa8	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 04:47:09.183+07	t	2026-10-12 04:47:09.185+07
bb9b0128-511d-4731-821e-9e7d9d17f742	482699483d876b944d56bf79535002028dbbce229790f60bf4ea0d20b501a7fc	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 04:47:18.451+07	t	2026-10-12 04:47:18.454+07
89ab27f4-f8c3-4a5f-afea-6fb0d82264eb	2e8a7577d7a464be00d86dae429ed846f4e85026ce2abf5a9fb6ebf7c18b40a8	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 04:47:39.973+07	t	2026-10-12 04:47:39.975+07
9bff744c-aae1-402d-89c2-8ac534dc5ee0	7e5cffd5ae0763ff7a810f68703aff7158b6f28cb4f9051fa68ee596822d5d6b	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 08:49:36.128+07	t	2026-10-12 08:49:36.148+07
70f59d6c-fba6-45b2-9940-df73175bac6b	aff81c500a04ae8b4c6b0c7b62df9d008d08e13de2705c61d5ea23dc67b38f5a	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 08:49:48.409+07	t	2026-10-12 08:49:48.412+07
647a2441-575b-42f5-b1d5-8781a2c81c20	d0007628aff03a28e248fe970d4bb582308957e81ba6521f9369882fbef8add8	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 08:55:30.469+07	t	2026-10-12 08:55:30.489+07
884e6e21-2c83-4f1c-b374-f5211b91bd49	2265faf96db23cf5d5392048ae2b93fccd3a76d057ec8ef5aa6e3a84f990382d	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 08:55:40.196+07	t	2026-10-12 08:55:40.198+07
fc549e0b-4b10-489b-ae7e-369ce014e3a5	e0a2191bf903b72d12d9cb2fb0f77929d9a40d6591b7b4c999acc9051a66eb90	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 09:05:32.061+07	t	2026-10-12 09:05:32.084+07
831d6f5f-649d-474d-94cd-269d32afa2df	5fdc1907d37ae9ae0bf8f7cca4e625689271debd2ed330064159366e8c89c7a2	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 09:05:38.699+07	t	2026-10-12 09:05:38.703+07
9fe2e66a-745e-4c46-a78a-99a0d797f12f	79147889dca56e6c793d2041fcc112d70bd69dd60955973bbcfd07ce28358690	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 09:27:05.3+07	t	2026-10-12 09:27:05.308+07
95f44629-175f-4947-bbb0-dec0ce8231b3	664342809f928473962370c6c1ef103ceea25ff6718f64c99fb027e7d02992ee	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 09:29:29.621+07	t	2026-10-12 09:29:29.623+07
cdf1e695-7ec6-4c4d-83ed-b4144c65e447	35b28952afbf53f963bbbcf007f82260b584eaa6a9b270ca173435b1704c9a27	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-11 09:31:58.548+07	t	2026-10-12 09:31:58.55+07
8e314a37-969b-485c-8041-f662e74a606c	3a74ff8950554218aea9798a1bd251b305adef0187533f0c1df57afaaf2832c8	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 05:21:37.017+07	t	2026-10-13 05:21:37.021+07
7dc6f6c0-e2a7-4921-85a0-0e2d1cab4444	ea3272c00db6d99af7096bf19d685727b4a96f7408207b8ba304c345e96ea99d	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 05:22:18.628+07	t	2026-10-13 05:22:18.631+07
f25ea87f-6cb0-452a-adbc-960ef119ccee	0f3fcb9934756e6126d7efc3e63c06029ba95ffe0f7b5908d5b49c1ad566dbbe	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 04:46:20.163+07	t	2026-10-13 04:46:20.183+07
e613420e-cb49-41c2-998e-330aeb543e68	32640d9a0b3c9ea4a3d19c369803239473d9df52d9f4b9422a4edffbbccd4f11	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 04:46:23.814+07	t	2026-10-13 04:46:23.816+07
0669b264-85a1-4338-917d-a1e1e6e9816b	c4837d7303b91b465f14e235667f9df87aee35eef2323325833689f2a715c44a	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 04:46:36.473+07	t	2026-10-13 04:46:36.478+07
a8c38f0b-0de8-40da-9ae3-5b6a9b38da7d	b7f51cc752d365d4558fb2e55f9fe7e022c1506bc59304dd5698a2470acb7a6b	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 04:46:46.367+07	t	2026-10-13 04:46:46.369+07
291ecd45-5724-4a5e-a798-585f96444815	5f03daf2a405aaba8888591a8d8c6e70c4447a76f99d49b400b99f583575c2cf	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 04:47:07.731+07	t	2026-10-13 04:47:07.732+07
b1f61dd8-00f1-4b17-8d3c-f920b5a3e5ad	1ae344c98bf10747936f9542af6a68ebd63be7f52f045d715160c9946c6d26df	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 04:52:30.105+07	t	2026-10-13 04:52:30.108+07
8be5c8d3-f680-4ff7-a46a-252a716a0f79	3089f2c643e226a8ef8c36bf57878b217a887afce136815e88cea2d2f58c47da	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 04:57:04.194+07	t	2026-10-13 04:57:04.197+07
8edfaff0-e5f4-4994-bbbd-d1fa8e2577b8	e74ef141d4992933bf5b9aed0768490f2045de69958fd3a0e43f03b012b8ec3a	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 04:57:15.699+07	t	2026-10-13 04:57:15.702+07
ec2fc3ce-f7dc-4fbf-8aa6-4af6e47a368b	fe6cde54011b8625583a48ccc952d7e9d782b91aa7972374c9aa1fb6459ad68f	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 04:57:30.286+07	t	2026-10-13 04:57:30.288+07
79ec7fcd-37db-48dc-8560-d3def4eec1ec	2b41c803240c33e2a95924d233d6f0d07e189ac4bdd461625a01cf42ea141753	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 04:57:31.27+07	t	2026-10-13 04:57:31.272+07
03423bb5-6c17-4f93-8e5a-d07985f18d00	c2a57557a43406656a2c070e2e409eae9fa9300360f65f10e310f02a7d4cb306	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 04:59:24.086+07	t	2026-10-13 04:59:24.089+07
f29790bb-86a5-4cc8-bd04-600102c29f4b	f1e4c9e86161f025c22729499f9c8595f0ba214ee3be44372dcb9d2bcd9bbd6e	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 04:59:24.533+07	t	2026-10-13 04:59:24.536+07
b5c6747f-5241-4085-8822-c25861c34edf	a038a7b0b4b3252144c104db76a4072383b0b5e320303be90ab393b24dcde2e4	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 04:59:35.767+07	t	2026-10-13 04:59:35.77+07
9bb33945-b584-4376-900b-dd9285603f9c	843b2b6211c0d85325f19ce09c3d391f3c09113381ef7cc06bb87db1ec417d46	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 05:10:40.952+07	t	2026-10-13 05:10:40.955+07
0dff130c-001b-423c-a7e0-1a09235a615d	a50e5cb69092b6d979f176b4d6e0679295dc2d75da25d934f6c1419ecdb25230	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 05:22:50.821+07	t	2026-10-13 05:22:50.824+07
82f7b96a-205b-49c8-8c3f-fa594cbf12f4	ae27a0a432c22d0eef9657f4556c4660f6ac43995b44ea0c715ec81d15933fc2	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 04:46:20.151+07	t	2026-10-13 04:46:20.209+07
cf47c96e-95ae-436c-9620-6e95c61c575e	3dbeb8359c965301368e5fcc010aaba1cf057a8c92c8bba6be659865204efe71	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 08:21:33.34+07	t	2026-10-13 08:21:33.36+07
878b9010-9b06-4747-977e-61c678ecc221	949156fcb1517a6bf86de1fbe5e63281477adbf91a77526b8e2a210151d15556	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 08:23:05.394+07	t	2026-10-13 08:23:05.395+07
c2125c3e-caa5-4356-875f-e4735e3fa4a9	1de7f5611531edb0f50d9fa12c46fcebd7a97778322aa06cd7bded8ce7f17e5d	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 08:44:02.03+07	t	2026-10-13 08:44:02.041+07
afbaef44-0583-455d-9732-6ca9e3b7129b	e43af809e62849da417c6c4867c079234e57137e6625d664d4238ed0b4be5195	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 08:44:01.991+07	t	2026-10-13 08:44:02.027+07
d5672856-8c8a-4a99-8baa-ea5a63473ce6	aed036c89b9e6338bda64e22798610450c864f89be804adab4384cfa1f54b4f5	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 08:44:29.319+07	t	2026-10-13 08:44:29.322+07
20fa987e-87ca-4bac-8f95-bd5f7fa4c962	788832ecde19f6b2ee85b385d5c91282e720075dd779006215196dd2d4170c82	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 10:07:01.98+07	t	2026-10-13 10:07:01.993+07
35092569-0bbf-40f3-8503-1af4ed74a6a9	6c138d4bc96ad9df1b2ee3fc9d98e98d6074cd8d31d285952dfa53d4bdec6318	0532e415-d82b-4cc9-9575-3164a62b9134	2026-11-12 10:07:16.468+07	f	2026-10-13 10:07:16.49+07
\.


--
-- TOC entry 5311 (class 0 OID 24958)
-- Dependencies: 240
-- Data for Name: refund; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.refund (id, payment_id, amount, status, created_at, reason) FROM stdin;
\.


--
-- TOC entry 5312 (class 0 OID 24972)
-- Dependencies: 241
-- Data for Name: review; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.review (id, user_id, movie_id, rating, comment, created_at) FROM stdin;
d28841b2-228a-45c0-ace1-c17a881daf5f	36d4b114-f98b-4d81-b85a-2b12c83763a0	816462de-aa8e-41ad-b09f-9f40e5447c45	5	A crime drama disguised as a superhero film. Perfect.	2026-09-05 16:35:37.536121+07
5df67107-95f3-46f0-ae6f-64352f6f29e5	36d4b114-f98b-4d81-b85a-2b12c83763a0	33413b36-db50-439e-ba5e-712f2cdcff2c	4	Mind-bending plot, but the emotional core could be stronger.	2026-09-11 16:35:37.536121+07
c9043ab8-6b77-4d4e-a5ee-d995d5e68fb0	36d4b114-f98b-4d81-b85a-2b12c83763a0	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	3	Impressive craft but hard to follow with so many characters.	2026-09-14 16:35:37.536121+07
67b3cb2b-294e-4b6e-9c06-30bccf8f4cce	36d4b114-f98b-4d81-b85a-2b12c83763a0	fb6daf10-29ff-421f-a7e9-6170757f0298	4	Great film, though the third act drags a little for me.	2026-09-16 16:35:37.536121+07
befb3097-a146-40a6-a6e6-b215450af963	2b120fc1-b911-4ccb-9c92-489f4085bc3b	816462de-aa8e-41ad-b09f-9f40e5447c45	5	Heath Ledger's performance is unforgettable. Best superhero movie ever made.	2026-09-22 16:35:37.536121+07
6fabd314-e096-4a85-8b59-11b58adbb493	2b120fc1-b911-4ccb-9c92-489f4085bc3b	33413b36-db50-439e-ba5e-712f2cdcff2c	5	Every rewatch reveals something new. Nolan at his best.	2026-09-19 16:35:37.536121+07
535e9dcb-9d41-457c-8af5-3a056182c09d	2b120fc1-b911-4ccb-9c92-489f4085bc3b	92fdc560-a622-4815-b002-49b3edfb445e	3	Powerful but overhyped. Joaquin carries the whole movie.	2026-09-15 16:35:37.536121+07
009e8998-fc09-4f1c-85a3-7791a51e77df	2b120fc1-b911-4ccb-9c92-489f4085bc3b	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	4	The payoff of 10 years of buildup. Pure fan service done right.	2026-09-21 16:35:37.536121+07
f9177c5e-7bb1-4662-9d67-9214ba3f79ff	2b120fc1-b911-4ccb-9c92-489f4085bc3b	fb6daf10-29ff-421f-a7e9-6170757f0298	5	Still the most emotional sci-fi journey I have ever seen. The docking scene gets me every time.	2026-09-23 16:35:37.536121+07
0551bc1a-3fd3-4e1d-b894-a9a271ab0f27	41a1bc2e-9019-4ef5-9f81-ce137b64351f	816462de-aa8e-41ad-b09f-9f40e5447c45	4	Dark, intense and brilliant. A bit long but worth it.	2026-09-17 16:35:37.536121+07
8bc1527c-9b6e-457c-a0dd-bd60b18ff530	41a1bc2e-9019-4ef5-9f81-ce137b64351f	92fdc560-a622-4815-b002-49b3edfb445e	2	Style over substance. I wanted to like it more.	2026-09-09 16:35:37.536121+07
254aa472-df9f-4069-9957-8d44e898f348	41a1bc2e-9019-4ef5-9f81-ce137b64351f	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	4	Three hours felt like one. The editing is phenomenal.	2026-09-18 16:35:37.536121+07
bae37a4c-a1bc-484a-8215-af51b794493c	41a1bc2e-9019-4ef5-9f81-ce137b64351f	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	3	Fun but predictable. The action is great, the story is not.	2026-09-13 16:35:37.536121+07
c8b48e19-1885-45d4-bc71-71eda37ac803	41a1bc2e-9019-4ef5-9f81-ce137b64351f	fb6daf10-29ff-421f-a7e9-6170757f0298	5	Hans Zimmer score alone is worth the ticket. A true masterpiece.	2026-09-20 16:35:37.536121+07
cb62a3f5-0b81-40f4-a89d-365f10a13953	0532e415-d82b-4cc9-9575-3164a62b9134	3bd56754-102a-400e-a452-0b67c34f747c	4	good	2026-09-27 08:24:04.705+07
7af2e2be-bc85-49e5-9eb3-81ceed45bd94	0532e415-d82b-4cc9-9575-3164a62b9134	33413b36-db50-439e-ba5e-712f2cdcff2c	5	So excited to watch this	2026-09-26 14:42:41.976+07
b032aa1b-2716-424b-b552-0db11d7477ce	36d4b114-f98b-4d81-b85a-2b12c83763a0	2868e707-bd8e-46d0-82b1-5e6c76974350	4	Emotional and spectacular.	2026-09-26 10:47:00+07
474f01f2-1df8-4f5c-86b2-ac2c1925977b	36d4b114-f98b-4d81-b85a-2b12c83763a0	a3a98f0d-362c-46ae-a190-e6e105d18bc0	3	A decent reboot of the formula.	2026-09-22 09:18:00+07
6d44bb59-b3d7-4d92-a068-fced21a52656	36d4b114-f98b-4d81-b85a-2b12c83763a0	32cecd54-f6ce-4281-b441-0a2a1e1ad697	4	Best sports film in years.	2026-09-19 08:22:00+07
125456de-d306-4088-a230-366b8840d887	36d4b114-f98b-4d81-b85a-2b12c83763a0	2b78b473-e498-4100-b278-4c3abcf75200	4	Stitch steals every scene.	2026-09-04 10:06:00+07
e821dab4-0a0f-4ad2-a21f-0cd8a5527d09	36d4b114-f98b-4d81-b85a-2b12c83763a0	083b7f00-28df-45bb-acfa-b51f806d6d71	4	Southern gothic horror done right.	2026-09-08 11:44:00+07
a91aa06e-7b4b-4d97-b450-a7ca1cd8cf10	36d4b114-f98b-4d81-b85a-2b12c83763a0	cda34e19-d0de-4996-9c7a-8e9aacc4753d	3	Charming blocky fun.	2026-08-28 09:30:00+07
9775ff94-c334-4aa3-ac02-0e7e2b48ea7e	36d4b114-f98b-4d81-b85a-2b12c83763a0	306a0398-0ba0-4665-93f4-2f72348bc52f	4	Not for the faint of heart.	2026-09-15 10:38:00+07
4b627981-f744-46ef-bc73-ffb34c2f8735	36d4b114-f98b-4d81-b85a-2b12c83763a0	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	4	A gorgeous adaptation of a beloved musical.	2026-09-09 08:55:00+07
e09cd648-d2c8-4bac-b5a2-786bf568bf76	36d4b114-f98b-4d81-b85a-2b12c83763a0	c28ed76f-6286-4744-a0c5-237a427f1c8d	3	A giant brawl on a massive scale. What else do you want?	2026-08-27 09:12:00+07
681bee34-96cc-4cc0-bc92-0ac2bb525a57	36d4b114-f98b-4d81-b85a-2b12c83763a0	b686decb-715b-4aec-9752-9f0ea7be1ed1	4	Pure fun from start to finish.	2026-08-30 10:20:00+07
f3aae471-db14-4cf2-bd68-fdf4e5fcb7bb	36d4b114-f98b-4d81-b85a-2b12c83763a0	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	4	Pixar back at their best.	2026-09-05 11:15:00+07
5c228bd3-f0b6-4b92-ba67-5eba26094105	36d4b114-f98b-4d81-b85a-2b12c83763a0	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	4	Long but worth every minute.	2026-09-14 09:40:00+07
f2c1fd9f-41ff-41b2-821b-f79adf9fff9c	2b120fc1-b911-4ccb-9c92-489f4085bc3b	2868e707-bd8e-46d0-82b1-5e6c76974350	5	Cameron keeps raising the bar. See it in IMAX.	2026-09-24 20:28:00+07
83b44ec0-028c-4af8-a954-6f03d507475b	2b120fc1-b911-4ccb-9c92-489f4085bc3b	e470de61-1c17-4195-88ee-a708a1b53bcf	4	Judy and Nick are back and better than ever.	2026-09-23 17:56:00+07
3bf7da1c-df6e-4934-9885-62d204989d4e	2b120fc1-b911-4ccb-9c92-489f4085bc3b	a3a98f0d-362c-46ae-a190-e6e105d18bc0	3	A fun ride, though the plot is familiar.	2026-09-20 15:10:00+07
f04157b8-f970-4c19-9896-f72358d7b8f4	2b120fc1-b911-4ccb-9c92-489f4085bc3b	32cecd54-f6ce-4281-b441-0a2a1e1ad697	5	The racing scenes are breathtaking.	2026-09-16 21:37:00+07
495b5c8f-58b0-4b0b-9f34-c1d75c02b76e	2b120fc1-b911-4ccb-9c92-489f4085bc3b	2b78b473-e498-4100-b278-4c3abcf75200	4	Charming and faithful to the original.	2026-08-31 16:25:00+07
d3a0a21d-17dd-475f-9c4c-e32ac5cd4c72	2b120fc1-b911-4ccb-9c92-489f4085bc3b	083b7f00-28df-45bb-acfa-b51f806d6d71	5	Coogler at his most ambitious. See it on the big screen.	2026-09-04 20:52:00+07
0979e499-4077-441a-abbc-a10e251af4a4	2b120fc1-b911-4ccb-9c92-489f4085bc3b	cda34e19-d0de-4996-9c7a-8e9aacc4753d	3	Better than expected. The kids loved it.	2026-08-23 14:07:00+07
c1a5fb41-93e1-4f9f-9dd9-c9eb18f74f03	2b120fc1-b911-4ccb-9c92-489f4085bc3b	306a0398-0ba0-4665-93f4-2f72348bc52f	5	Eggers crafted pure atmosphere. Terrifying.	2026-09-11 23:14:00+07
602d0f6f-0ec7-4b8a-8801-66ab3e2e32a0	2b120fc1-b911-4ccb-9c92-489f4085bc3b	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	4	A fun adventure with beautiful music.	2026-08-29 17:33:00+07
052c19df-7ea7-4bbc-a9a8-59bc60781365	2b120fc1-b911-4ccb-9c92-489f4085bc3b	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	5	The songs and visuals are stunning.	2026-09-06 15:26:00+07
ebbe16ea-7b28-423f-9abd-29e83a7e73ba	2b120fc1-b911-4ccb-9c92-489f4085bc3b	c28ed76f-6286-4744-a0c5-237a427f1c8d	3	Great monster fights, thin plot.	2026-08-22 16:48:00+07
6f147656-9be1-4de7-ad63-8bbe3f19c0b6	2b120fc1-b911-4ccb-9c92-489f4085bc3b	b686decb-715b-4aec-9752-9f0ea7be1ed1	5	Hilarious and chaotic in the best way.	2026-08-25 19:44:00+07
0e756541-f908-4a86-adf0-cee7477e1b98	2b120fc1-b911-4ccb-9c92-489f4085bc3b	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	4	Funny and heartfelt. Great for the whole family.	2026-09-01 18:05:00+07
8a157918-a1ad-40fe-a2e1-f8c82e8a6d09	2b120fc1-b911-4ccb-9c92-489f4085bc3b	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	5	A visual masterpiece. The desert battles are unforgettable.	2026-09-10 14:23:00+07
32e1021f-ec43-48d6-a3ff-f1deb8f85385	41a1bc2e-9019-4ef5-9f81-ce137b64351f	2868e707-bd8e-46d0-82b1-5e6c76974350	5	The best-looking film of the year.	2026-09-25 21:04:00+07
33c6a548-794f-4ba2-9c14-8763b4b39739	41a1bc2e-9019-4ef5-9f81-ce137b64351f	e470de61-1c17-4195-88ee-a708a1b53bcf	4	Smart, funny and full of heart.	2026-09-24 12:33:00+07
17636169-f9f3-443b-8bc7-b620fe3be020	41a1bc2e-9019-4ef5-9f81-ce137b64351f	a3a98f0d-362c-46ae-a190-e6e105d18bc0	4	The dinosaur sequences are top notch.	2026-09-21 22:41:00+07
e9005369-2073-4d1e-9014-b2cb0de5dbf1	41a1bc2e-9019-4ef5-9f81-ce137b64351f	32cecd54-f6ce-4281-b441-0a2a1e1ad697	5	Pitt still has it. Fast, fun and emotional.	2026-09-18 19:49:00+07
f064540f-b09d-4738-81fc-dd46b2459f9d	41a1bc2e-9019-4ef5-9f81-ce137b64351f	2b78b473-e498-4100-b278-4c3abcf75200	3	Cute but the original is still better.	2026-09-02 13:58:00+07
3f21bcdc-eb6b-4871-8e12-0d7a50d7b8b9	41a1bc2e-9019-4ef5-9f81-ce137b64351f	083b7f00-28df-45bb-acfa-b51f806d6d71	5	The soundtrack alone is worth the ticket.	2026-09-07 18:19:00+07
9347b452-c222-4bff-b8dc-33a8829f5213	41a1bc2e-9019-4ef5-9f81-ce137b64351f	cda34e19-d0de-4996-9c7a-8e9aacc4753d	4	Surprisingly fun for fans of the game.	2026-08-26 21:21:00+07
2f3ea02f-d531-4a78-a1c7-1a1a25308d3e	41a1bc2e-9019-4ef5-9f81-ce137b64351f	306a0398-0ba0-4665-93f4-2f72348bc52f	4	Gorgeous cinematography and a haunting score.	2026-09-13 19:02:00+07
ae7f5b41-3581-4d1c-a05c-5f430baedf62	41a1bc2e-9019-4ef5-9f81-ce137b64351f	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	4	Kids will love it, songs are catchy.	2026-09-02 12:47:00+07
5e95f6be-06d3-4d13-99f8-bb33465a3cd3	41a1bc2e-9019-4ef5-9f81-ce137b64351f	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	5	Cynthia Erivo is phenomenal as Elphaba.	2026-09-08 22:09:00+07
44f85b20-d089-4701-990d-bc86c51efc58	41a1bc2e-9019-4ef5-9f81-ce137b64351f	c28ed76f-6286-4744-a0c5-237a427f1c8d	4	Turn your brain off and enjoy.	2026-08-24 20:37:00+07
de5a6acf-2a44-4088-87eb-b5c2e48e904e	41a1bc2e-9019-4ef5-9f81-ce137b64351f	b686decb-715b-4aec-9752-9f0ea7be1ed1	4	Ryan Reynolds never misses.	2026-08-28 13:02:00+07
d6580014-3ded-4e34-bb8c-33d8cdcd05a4	41a1bc2e-9019-4ef5-9f81-ce137b64351f	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	5	Anxiety was so relatable. I cried twice.	2026-09-03 21:30:00+07
370b1d68-825a-44b8-9c25-3dd6906899c0	41a1bc2e-9019-4ef5-9f81-ce137b64351f	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	5	Villeneuve outdid himself. Better than the first one.	2026-09-12 20:11:00+07
137d04e5-c6d2-40ef-b4ef-f4bdc044eea0	dc701384-1292-4a5b-b7a5-907c7d88acfa	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	5	Visually stunning and epic in every way. Villeneuve nailed it.	2026-09-27 12:58:57.596701+07
37768e65-d382-4d95-bbbd-bb6443f29c25	d36f5e18-7715-4ad1-a3ca-14e8366ae7bf	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	4	Great world building, the sandworm scenes are unforgettable.	2026-09-27 09:58:57.596701+07
7a2fdad3-4776-4bd9-9021-09fd0ad559c8	1b317f7f-9b4c-4eb8-b181-3e0d97f77032	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	5	Best sci-fi sequel in years. The ending gives me chills.	2026-09-27 06:58:57.596701+07
575ba917-f66a-40b6-a6e3-770315346ff2	dfdbc0cb-97a7-4e58-be55-316f5e3be7c6	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	3	A bit slow in the middle, but the payoff is worth it.	2026-09-27 03:58:57.596701+07
6831929f-5e05-4b0c-acd4-d8e097bcf364	9c1377c7-8166-4434-947d-6689f0f30ce5	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	4	Soundtrack and cinematography are top notch. Highly recommend.	2026-09-27 00:58:57.596701+07
92ce382c-d69c-4f82-8cdf-999aeb236fa5	e2cf612e-df3a-4059-b59b-8070b9162d8c	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	5	Chani and Paul chemistry is the heart of this movie.	2026-09-26 21:58:57.596701+07
7459e677-5e65-4870-8db8-b77b31b9f764	81abc3da-b029-40de-8794-7ac6633af1c6	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	4	The battle sequences are intense and beautifully shot.	2026-09-26 18:58:57.596701+07
a59dc18a-bd88-4fa0-a693-af530bd2bb8e	c9720de8-2768-4e83-b710-adb725f60bb6	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	5	Instant classic. Already planning a second watch in IMAX.	2026-09-26 15:58:57.596701+07
6a4c8755-4dc2-461d-9cd6-502a847be243	fc81f658-8eb4-464d-beb5-d8443623095c	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	3	Good movie but the book is still better in my opinion.	2026-09-26 12:58:57.596701+07
3e37765f-e4ce-48a3-9524-550d2813f66c	8de53226-2f70-4074-aef7-5768102612b9	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	4	Timothy Chalamet really grew into the role. Amazing performance.	2026-09-26 09:58:57.596701+07
1e883c1e-91c1-4214-9898-e6df59d13ac8	0532e415-d82b-4cc9-9575-3164a62b9134	306a0398-0ba0-4665-93f4-2f72348bc52f	4	new review	2026-09-28 01:55:14.367+07
\.


--
-- TOC entry 5298 (class 0 OID 24791)
-- Dependencies: 227
-- Data for Name: room; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.room (id, cinema_id, name) FROM stdin;
67746a7f-9a3e-4066-b7ac-965f8012ebe0	f6fa371f-ea95-4457-afd8-3a8ca67a10d8	Screen 1
709a45fd-ae42-4ae7-9ba9-3e3136559a2f	f6fa371f-ea95-4457-afd8-3a8ca67a10d8	Screen 2
7f5da690-5f42-4dff-8b91-2a62900b4402	f6fa371f-ea95-4457-afd8-3a8ca67a10d8	Screen 3
d0d10143-f2d4-4b47-88b9-8e1875d4c51d	f6fa371f-ea95-4457-afd8-3a8ca67a10d8	Screen 4
aef42a98-9872-4085-9f7f-211d132b11ec	f6fa371f-ea95-4457-afd8-3a8ca67a10d8	Screen 5
88aaf4c6-9e72-4375-a597-ceaa7e655726	d5385e1f-7e27-41b7-a630-ba7645d34f48	Screen 1
71b4fa95-1f31-4945-8dca-46344ab5d599	d5385e1f-7e27-41b7-a630-ba7645d34f48	Screen 2
b54d4b4f-37e0-42d5-a409-45df301eb14f	d5385e1f-7e27-41b7-a630-ba7645d34f48	Screen 3
47339f7a-abb9-4618-9f21-14ba380d5425	d5385e1f-7e27-41b7-a630-ba7645d34f48	Screen 4
5b46e328-c306-4454-9fcb-87c021f4a18f	7e7a77f0-93b0-4fcf-96e2-287f9d400e2d	Screen 1
7b7775c6-784b-4a25-a982-4436e7198505	7e7a77f0-93b0-4fcf-96e2-287f9d400e2d	Screen 2
23a2cc24-d621-463b-83c7-4079e33b2d69	7e7a77f0-93b0-4fcf-96e2-287f9d400e2d	Screen 3
d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	7e7a77f0-93b0-4fcf-96e2-287f9d400e2d	Screen 4
6ca0280c-04d3-4615-8dce-04a677a2da42	7e7a77f0-93b0-4fcf-96e2-287f9d400e2d	Screen 5
36bfec9f-ffbd-4853-b610-252421f84fdf	d665c337-3b42-40dc-b18c-5cfdcfcb0421	Screen 1
297dfc10-2b90-46ba-a609-4f90eb6e2dee	d665c337-3b42-40dc-b18c-5cfdcfcb0421	Screen 2
fdb18651-6ff0-4c50-b238-6932cf0e206f	d665c337-3b42-40dc-b18c-5cfdcfcb0421	Screen 3
7dc05d74-75a0-43ee-8586-98654a60f51a	d665c337-3b42-40dc-b18c-5cfdcfcb0421	Screen 4
c62a867c-fa38-4694-a44e-3af9757b4ae9	d665c337-3b42-40dc-b18c-5cfdcfcb0421	Screen 5
b966bff4-2b35-44dc-a8d9-2952942045b2	d665c337-3b42-40dc-b18c-5cfdcfcb0421	Screen 6
80863d7d-473f-486c-b513-6eeb60183540	f94f6016-f9f0-45d2-b50d-d33b8be0d068	Screen 1
ede64228-ecaa-49c0-afe4-25aac20d18e7	f94f6016-f9f0-45d2-b50d-d33b8be0d068	Screen 2
0a247341-7752-4cc1-9d81-a27e482a6659	f94f6016-f9f0-45d2-b50d-d33b8be0d068	Screen 3
bc141a47-14b0-4d1e-8418-4f486b0d8576	f94f6016-f9f0-45d2-b50d-d33b8be0d068	Screen 4
ad0f5daf-710c-4589-b380-28a8e61beb02	f94f6016-f9f0-45d2-b50d-d33b8be0d068	Screen 5
d0110aa9-d621-4b91-8405-8a3cff85eac6	b87c2c53-1843-43c8-bbab-99b9a60eff4a	Screen 1
6caebd8c-1d89-4656-957b-7f91e036b116	b87c2c53-1843-43c8-bbab-99b9a60eff4a	Screen 2
40f9807b-4f8b-4d94-b8fb-4523259a5513	b87c2c53-1843-43c8-bbab-99b9a60eff4a	Screen 3
f1ab5868-4dbc-43d2-903f-6a3d809becd5	b87c2c53-1843-43c8-bbab-99b9a60eff4a	Screen 4
01ff3998-0aec-4109-82c8-b1be3742d0d3	b87c2c53-1843-43c8-bbab-99b9a60eff4a	Screen 5
\.


--
-- TOC entry 5301 (class 0 OID 24823)
-- Dependencies: 230
-- Data for Name: room_seat_config; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.room_seat_config (id, room_id, row_label, segment_start, segment_end, seat_type_id) FROM stdin;
5306d707-d3fe-4f74-99e0-b863bed502f0	67746a7f-9a3e-4066-b7ac-965f8012ebe0	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
92dd3d01-be69-4825-8488-9a878e6eb657	67746a7f-9a3e-4066-b7ac-965f8012ebe0	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
697c4564-af56-46fa-a56b-34b428071073	67746a7f-9a3e-4066-b7ac-965f8012ebe0	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
89cc6073-797c-45e1-adf3-1079c3fa7760	67746a7f-9a3e-4066-b7ac-965f8012ebe0	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
b7925939-d60e-49f2-b850-c6aa2f2e2d27	67746a7f-9a3e-4066-b7ac-965f8012ebe0	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
4e4d5900-68f5-431f-a464-dacf2a988413	67746a7f-9a3e-4066-b7ac-965f8012ebe0	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
095c5c7e-df75-45c8-ae1c-1f0ea9992add	67746a7f-9a3e-4066-b7ac-965f8012ebe0	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
cc454266-5a72-43f8-81fc-3a9d68f3d453	67746a7f-9a3e-4066-b7ac-965f8012ebe0	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
6059ce95-c52b-48e9-bbe0-7823b7cb61f3	67746a7f-9a3e-4066-b7ac-965f8012ebe0	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
8c04aa1b-14e9-49d2-9df4-47d9fcc0af7d	67746a7f-9a3e-4066-b7ac-965f8012ebe0	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
619e8b67-cddc-42a9-8b4b-583bf566016c	67746a7f-9a3e-4066-b7ac-965f8012ebe0	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
2ef47d29-5db0-4ca2-81d8-e1cb91da9eac	67746a7f-9a3e-4066-b7ac-965f8012ebe0	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
0d62e5c7-03e6-4c80-9b8a-9ce8fa696d75	67746a7f-9a3e-4066-b7ac-965f8012ebe0	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
46ed2161-9b49-407c-a8b8-2ba45c92ff20	67746a7f-9a3e-4066-b7ac-965f8012ebe0	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
e5285d97-d75f-4170-890e-99d08545376f	67746a7f-9a3e-4066-b7ac-965f8012ebe0	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6b5dc81a-3c44-4d3c-9b55-b00cccad1947	67746a7f-9a3e-4066-b7ac-965f8012ebe0	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
15c0aad4-dace-4c7b-9ec7-1b65caa3b1ce	67746a7f-9a3e-4066-b7ac-965f8012ebe0	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
03246ffd-6882-4f5a-a27d-ba8c479c825b	67746a7f-9a3e-4066-b7ac-965f8012ebe0	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
7abfb89e-91d1-4c24-a030-11d6b13d9d7d	67746a7f-9a3e-4066-b7ac-965f8012ebe0	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
57d7ef73-1c12-4c69-ad6d-58957d5ed000	67746a7f-9a3e-4066-b7ac-965f8012ebe0	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
7ef35292-d3a7-4894-8293-114028cb92e1	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
994d9b17-05fb-433b-88de-27eb54e0c08e	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
dd57fa6c-8f28-4956-a9fe-544ca73c54c0	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
24882f62-bcda-4949-b3c2-03142df561db	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
68a24418-0dcd-409d-971a-651b56469ce6	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
742e088c-cb8a-4b36-98e5-71aeb7106f79	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
377d06d4-85ef-4207-aed1-c24e226b668a	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
5059bbbe-ab5c-488a-813b-5c65f1e28928	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
21ca84b0-ef1b-4852-8547-3de7330cc726	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
464505b8-772d-4b98-a08d-4e66f79f56bf	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
982c0c26-079e-40fd-a677-786848c1d6dc	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
c4672192-1056-4fe7-a804-59e9a7162f67	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
e5677a5d-a828-4843-b35f-95b07de9a618	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
4d946037-3e82-4607-8da5-db2eecdafbec	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
916714c0-a241-428c-a22d-8cac22a4e3ed	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
3541cdc5-b733-4f1b-8b8d-a37e6c3c890c	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
9c5c5b65-19cd-4719-bf39-43891dc2b06a	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
b76c4f43-36b3-41cb-a4df-2b15f50ba911	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
bfe2bd2f-f4e7-4039-ab31-734aae7ed4f2	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
4e7ea7c7-86d2-477d-8d90-08fee215a847	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
dd8e6dea-8e16-401a-a239-ce363f10cc09	7f5da690-5f42-4dff-8b91-2a62900b4402	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6e2128c6-00ae-469c-be66-bf5575ff2347	7f5da690-5f42-4dff-8b91-2a62900b4402	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
61f79dc9-5381-4fdf-b5da-10f72f97a6b0	7f5da690-5f42-4dff-8b91-2a62900b4402	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
dddd933f-b2e6-4e28-83f8-6037152a1d25	7f5da690-5f42-4dff-8b91-2a62900b4402	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
2eaca4dc-b317-44d8-aae5-6c97182782b8	7f5da690-5f42-4dff-8b91-2a62900b4402	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
0871feb8-2fb1-46a0-823c-eca934ebd5b5	7f5da690-5f42-4dff-8b91-2a62900b4402	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
853471bd-d7f4-45dd-b507-bb3312617c35	7f5da690-5f42-4dff-8b91-2a62900b4402	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
d85fd317-ac2b-4c18-940a-c7df4888bb1f	7f5da690-5f42-4dff-8b91-2a62900b4402	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
e05a5dd9-1350-449f-8b5c-a7acc191b940	7f5da690-5f42-4dff-8b91-2a62900b4402	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
8bbcfca2-a193-4a6e-934d-e94c6148f9f8	7f5da690-5f42-4dff-8b91-2a62900b4402	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
f3ce02be-0735-4fd8-a2db-c6496e5c38b7	7f5da690-5f42-4dff-8b91-2a62900b4402	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
9c47e8e0-5657-49de-b594-b649482100f1	7f5da690-5f42-4dff-8b91-2a62900b4402	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
2243d35e-3e9d-416b-bd66-44881c080118	7f5da690-5f42-4dff-8b91-2a62900b4402	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
fe2976c1-40ec-4dbd-865c-10c5f8bcf5b6	7f5da690-5f42-4dff-8b91-2a62900b4402	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
45bb8e53-a56d-4204-9acf-f62010b741d3	7f5da690-5f42-4dff-8b91-2a62900b4402	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6ad7f8f5-adaa-4873-807e-746ad9f51804	7f5da690-5f42-4dff-8b91-2a62900b4402	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
e2b88532-8e36-4593-b395-39eec70317dd	7f5da690-5f42-4dff-8b91-2a62900b4402	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
d9da1196-5cb0-4e65-9a96-371bb0ace4f5	7f5da690-5f42-4dff-8b91-2a62900b4402	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
693a91b0-df0e-46dc-a492-c11243a94870	7f5da690-5f42-4dff-8b91-2a62900b4402	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
4bdfaac5-814d-4265-a058-c73534ef1fac	7f5da690-5f42-4dff-8b91-2a62900b4402	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
ba9f3358-e347-491c-9f7b-aff3a5b0846e	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
d15e80d2-fa63-4cc5-8c3e-5440a4c998f1	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
7f297d50-6a22-4962-85e9-a4728e0222fe	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
21af5a23-7161-47bd-8b4d-ec774186d685	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
1a41b0fb-d2b4-491a-bf60-ecb2b456cc47	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
e286b8c2-1553-4f1e-a404-e78a7fd330bf	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
c4042b88-9f46-4ebe-b337-de14f66e2ff3	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
dbebcfbb-1d27-48e7-9174-6a194413b0d7	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
e335d767-5920-41c3-8c6e-e1567090718b	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
c64c143b-9331-4849-9f28-801450647d36	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
423f0e64-578d-4b24-a842-383f771f5b28	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
c4be2b75-1776-4803-a429-f6561f4e1cff	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
17f27824-b9b6-4f66-aaa9-7c4b4ec9f2a6	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
01dd9c34-5836-458f-9b6c-675f879aa0b3	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
f1b40911-c186-4cf1-85a0-8e98896955ab	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
e208c805-b38e-4955-b95b-c52faea6ca1b	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
1d1eecd4-683d-4000-b44f-864d49d4ceba	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
10a5c0ae-778a-42b1-b11c-0a8c5a38bef5	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
4bf85345-71d6-44cb-bd3e-a274d1c65ab0	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
d25d3c4f-9c6a-4302-aa37-fb5644b5fc44	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
a467c8d7-fb85-4772-9c81-e2453fb890c6	aef42a98-9872-4085-9f7f-211d132b11ec	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
aa639870-254d-440e-9c91-b9c2f2728e90	aef42a98-9872-4085-9f7f-211d132b11ec	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
2f6e323b-79f1-4e1b-9b5d-570d2a3a5600	aef42a98-9872-4085-9f7f-211d132b11ec	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
1f00c43e-16ee-4bab-8b07-28429435ad47	aef42a98-9872-4085-9f7f-211d132b11ec	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
da754630-ee91-4c71-87bd-1ce65dc8a746	aef42a98-9872-4085-9f7f-211d132b11ec	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
06764251-f0de-4598-9e93-b60ca13bd6ce	aef42a98-9872-4085-9f7f-211d132b11ec	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
ef89af52-0bac-4e2d-a2f2-066584a0e120	aef42a98-9872-4085-9f7f-211d132b11ec	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
a6301e83-f4b9-474b-83ce-57fd369c2a87	aef42a98-9872-4085-9f7f-211d132b11ec	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
ff3e8589-cc0a-434d-9f0f-9be450208cbe	aef42a98-9872-4085-9f7f-211d132b11ec	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
e2deac83-75ab-4a26-8286-5c436e0bd514	aef42a98-9872-4085-9f7f-211d132b11ec	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
f1a364b2-470b-4bdd-91b4-43f85a7b0cbd	aef42a98-9872-4085-9f7f-211d132b11ec	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
f197b899-8fc6-43ff-b47f-ec9bd7fcba94	aef42a98-9872-4085-9f7f-211d132b11ec	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
b91b0664-2c4f-4802-9984-73a7cc73c675	aef42a98-9872-4085-9f7f-211d132b11ec	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
e7b98b84-47f5-48ec-8d8a-69be2487ce34	aef42a98-9872-4085-9f7f-211d132b11ec	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
cf085432-f973-4f76-ae8a-5b998033f2f7	aef42a98-9872-4085-9f7f-211d132b11ec	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
260b5ed8-d812-4997-84ad-e72d5b6825ac	aef42a98-9872-4085-9f7f-211d132b11ec	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
7c7ca30c-c1b0-4902-8b9e-fcb212443875	aef42a98-9872-4085-9f7f-211d132b11ec	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
37c2d4ec-a918-4d2e-ac9b-02175e97c9a7	aef42a98-9872-4085-9f7f-211d132b11ec	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
faf70797-ed96-4749-b1a6-c3b89544538a	aef42a98-9872-4085-9f7f-211d132b11ec	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
612181d3-5a4e-4b8e-adc3-9da4c25f1d4f	aef42a98-9872-4085-9f7f-211d132b11ec	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
c72167ee-e8f7-4e67-bff8-7ad9dc024d3a	88aaf4c6-9e72-4375-a597-ceaa7e655726	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
25e8ee79-d12c-44aa-94eb-ca4116349d33	88aaf4c6-9e72-4375-a597-ceaa7e655726	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
d0728c5d-f0d1-4644-a0b8-41875117be74	88aaf4c6-9e72-4375-a597-ceaa7e655726	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
3102c2e0-7294-48c3-8ebb-da5c63693505	88aaf4c6-9e72-4375-a597-ceaa7e655726	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
af2f5d8e-a3d9-4174-8e54-3ec9a3a3365b	88aaf4c6-9e72-4375-a597-ceaa7e655726	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
772f694a-ed98-4620-b942-3a45c2cc9397	88aaf4c6-9e72-4375-a597-ceaa7e655726	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
ccd0030c-783a-4be8-9f58-5df870a2adf3	88aaf4c6-9e72-4375-a597-ceaa7e655726	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
66021da4-d1e4-4e8a-bffe-b34b4c94328e	88aaf4c6-9e72-4375-a597-ceaa7e655726	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
168da05a-d698-48b3-bd26-9c21086eab39	88aaf4c6-9e72-4375-a597-ceaa7e655726	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
24390b07-fb9b-466a-86c9-2afae82a1210	88aaf4c6-9e72-4375-a597-ceaa7e655726	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
b561af8b-b688-45ec-a590-b3f97f9f6382	88aaf4c6-9e72-4375-a597-ceaa7e655726	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
36d2b3db-23c6-4bac-b231-63065538e1cd	88aaf4c6-9e72-4375-a597-ceaa7e655726	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
a6621b3f-dc3e-4ecc-a7c1-4afdef4cf4fc	88aaf4c6-9e72-4375-a597-ceaa7e655726	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
0890172f-daed-45fb-a2c8-03650ddfc45e	88aaf4c6-9e72-4375-a597-ceaa7e655726	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6303fa2b-3fb9-4d00-8b87-e36d21da5b74	88aaf4c6-9e72-4375-a597-ceaa7e655726	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
04b314e7-03ab-4df7-83d9-72bcdf62ed33	88aaf4c6-9e72-4375-a597-ceaa7e655726	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
eb1970c5-7968-4382-a154-1f78e785581f	88aaf4c6-9e72-4375-a597-ceaa7e655726	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
2e51b4a4-65f5-4e0c-9390-d04ccd4685d3	88aaf4c6-9e72-4375-a597-ceaa7e655726	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
6aa8740d-0000-4983-8251-d3b8d1f1ecbf	88aaf4c6-9e72-4375-a597-ceaa7e655726	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
22574f4e-d7ef-4ca9-92b5-ac9573847aae	88aaf4c6-9e72-4375-a597-ceaa7e655726	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
d22f45f2-a430-485b-99b2-82217da69a26	71b4fa95-1f31-4945-8dca-46344ab5d599	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
9ed422c4-42b3-45ba-b72f-a42c1d2e3065	71b4fa95-1f31-4945-8dca-46344ab5d599	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
3d4bc498-f537-495a-821e-5670a2653a44	71b4fa95-1f31-4945-8dca-46344ab5d599	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
7c643cef-40ff-47c9-86d0-adbd850aa70e	71b4fa95-1f31-4945-8dca-46344ab5d599	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
1d97eb38-8fb1-4fea-b0b9-4a944c16344d	71b4fa95-1f31-4945-8dca-46344ab5d599	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
f18240a2-5138-43f0-b729-a24ebe3158df	71b4fa95-1f31-4945-8dca-46344ab5d599	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
e518c90a-313d-4a16-9b98-1a47fd886239	71b4fa95-1f31-4945-8dca-46344ab5d599	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
32c7554e-f35e-4949-936c-1a7d3c98d072	71b4fa95-1f31-4945-8dca-46344ab5d599	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
e0ef3f1e-88f8-4fe6-8cb7-3804989f0809	71b4fa95-1f31-4945-8dca-46344ab5d599	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
6bd526e9-0d0c-4046-9bab-95a8f8aa5a86	71b4fa95-1f31-4945-8dca-46344ab5d599	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
2a8a4590-b2e3-4c10-9cba-15123f4946dc	71b4fa95-1f31-4945-8dca-46344ab5d599	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
88316b22-c988-40c9-8315-643cd50765bc	71b4fa95-1f31-4945-8dca-46344ab5d599	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
04438532-4942-4661-a2f5-22802c912a77	71b4fa95-1f31-4945-8dca-46344ab5d599	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
ffb3161a-abac-4100-b57a-e5b90d08e39f	71b4fa95-1f31-4945-8dca-46344ab5d599	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
b676a9f2-00ea-465d-b314-085680999eff	71b4fa95-1f31-4945-8dca-46344ab5d599	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
12851ea3-af7e-4913-a6db-687409995e94	71b4fa95-1f31-4945-8dca-46344ab5d599	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
cb7f801a-e351-4071-8060-76d3e7a1f023	71b4fa95-1f31-4945-8dca-46344ab5d599	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
696a4961-083d-4e6d-88ce-2be3915d002a	71b4fa95-1f31-4945-8dca-46344ab5d599	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
42e16cd2-7152-48ce-b387-d9eba3377718	71b4fa95-1f31-4945-8dca-46344ab5d599	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
bdbde5e2-304b-4fbc-91c4-b1efe95ce473	71b4fa95-1f31-4945-8dca-46344ab5d599	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
f1006ff2-046e-4ed9-98fb-74a7673c9fa0	b54d4b4f-37e0-42d5-a409-45df301eb14f	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
ec1be713-3c04-4812-8c19-a3d476e92551	b54d4b4f-37e0-42d5-a409-45df301eb14f	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6abbce1a-0bce-4194-a342-d6fa7c0c31c0	b54d4b4f-37e0-42d5-a409-45df301eb14f	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
0cc0a756-7802-45f1-8fa1-5faad3c86755	b54d4b4f-37e0-42d5-a409-45df301eb14f	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
0a3084d7-277b-46d0-97cb-16fdd89e869f	b54d4b4f-37e0-42d5-a409-45df301eb14f	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
9cdda411-488a-44b1-aa75-8923b2317c3a	b54d4b4f-37e0-42d5-a409-45df301eb14f	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
7002fe86-23cd-417d-8b92-acf2a28f9337	b54d4b4f-37e0-42d5-a409-45df301eb14f	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
3f988d20-ba9d-44bb-ad3e-efb09739317e	b54d4b4f-37e0-42d5-a409-45df301eb14f	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
d4b60268-74bf-4358-9475-d2a575f6d96b	b54d4b4f-37e0-42d5-a409-45df301eb14f	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
1fc1aa34-6f68-4b75-b20d-2dbef32a5e6b	b54d4b4f-37e0-42d5-a409-45df301eb14f	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
da8ce0f5-703e-4084-b24a-55993025a631	b54d4b4f-37e0-42d5-a409-45df301eb14f	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
c5c80127-67ea-429e-9459-238a59e808e7	b54d4b4f-37e0-42d5-a409-45df301eb14f	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
29de5ab6-d0f6-42ff-8cc1-84f01663afdb	b54d4b4f-37e0-42d5-a409-45df301eb14f	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
764c7634-17d9-4bb3-9ca4-6d0b8534c72a	b54d4b4f-37e0-42d5-a409-45df301eb14f	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
e8ee4f28-0fcb-400a-b2de-26e06682b9bc	b54d4b4f-37e0-42d5-a409-45df301eb14f	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
ee801ec4-efc8-4a1d-9537-1eb3bd58b2de	b54d4b4f-37e0-42d5-a409-45df301eb14f	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
c3b6f85c-b8a9-4848-9e9b-39488c7b775e	b54d4b4f-37e0-42d5-a409-45df301eb14f	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
c1b70971-eaae-41da-8b46-c6fd33842ec3	b54d4b4f-37e0-42d5-a409-45df301eb14f	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
a0c47245-7ae4-4e24-b6f1-f879840ae418	b54d4b4f-37e0-42d5-a409-45df301eb14f	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
bceb8685-1b4c-4134-8074-18e7383ff48c	b54d4b4f-37e0-42d5-a409-45df301eb14f	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
12fce478-c83b-45dc-8618-33066fb043dd	47339f7a-abb9-4618-9f21-14ba380d5425	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
8a14faa7-f8ef-4c61-9a8d-3775fe992119	47339f7a-abb9-4618-9f21-14ba380d5425	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
d822ade4-df39-4204-a689-5e1c53d80cb5	47339f7a-abb9-4618-9f21-14ba380d5425	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
78da38a9-ced4-4b5d-8e6e-50b8806aedfb	47339f7a-abb9-4618-9f21-14ba380d5425	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
cbac0edb-0dc5-4567-9e71-8d5b5e56ab72	47339f7a-abb9-4618-9f21-14ba380d5425	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
de67b28e-e0f6-4407-9587-387f3c48eb3b	47339f7a-abb9-4618-9f21-14ba380d5425	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
85a13914-75d4-4532-a4d2-a16968c85b05	47339f7a-abb9-4618-9f21-14ba380d5425	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
9fed05ac-cac6-43b5-a12f-c87722145e8b	47339f7a-abb9-4618-9f21-14ba380d5425	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
db379e24-c47f-439d-bd89-44900950b819	47339f7a-abb9-4618-9f21-14ba380d5425	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
b0494f75-4afc-44a3-b1f2-e28d295659fd	47339f7a-abb9-4618-9f21-14ba380d5425	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
44581572-bc6f-4341-8aba-10c2a858cbb9	47339f7a-abb9-4618-9f21-14ba380d5425	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
0fc2cf36-d992-4c71-a0d7-402f12f8694d	47339f7a-abb9-4618-9f21-14ba380d5425	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
7d6252dc-e117-4bc0-a22f-937b1b8ea8d9	47339f7a-abb9-4618-9f21-14ba380d5425	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
4bf4fa89-ee77-420c-a780-c8ca91c32529	47339f7a-abb9-4618-9f21-14ba380d5425	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
ddca198e-d7e9-42c1-8e05-3f081542e576	47339f7a-abb9-4618-9f21-14ba380d5425	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
5d322126-0f2b-4e66-8731-0a12020c981b	47339f7a-abb9-4618-9f21-14ba380d5425	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
bfdb9993-e002-4cd8-abc4-7be36eef3ea6	47339f7a-abb9-4618-9f21-14ba380d5425	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
a67f9de9-d3c5-4975-a5cf-5111ec0911fc	47339f7a-abb9-4618-9f21-14ba380d5425	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
a13ef92c-79b8-4593-b18b-9bb082db7f13	47339f7a-abb9-4618-9f21-14ba380d5425	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
fbfb7b16-018c-4561-a5fd-f2f0a02b722c	47339f7a-abb9-4618-9f21-14ba380d5425	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
a4bbb896-148b-43c5-ab71-e4341090e788	5b46e328-c306-4454-9fcb-87c021f4a18f	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
73168230-ced5-4ff1-a644-44e53a8722f0	5b46e328-c306-4454-9fcb-87c021f4a18f	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
c8d05a80-4fe5-421e-b78a-03f4890e4fa1	5b46e328-c306-4454-9fcb-87c021f4a18f	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
3118504c-9ef5-496d-945e-0529c77f41ea	5b46e328-c306-4454-9fcb-87c021f4a18f	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
fa34a09d-08e8-4385-affd-891eb889642b	5b46e328-c306-4454-9fcb-87c021f4a18f	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
9bb394b0-df0e-42e8-86a9-541a836e879c	5b46e328-c306-4454-9fcb-87c021f4a18f	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6b56359f-e140-4140-b198-14ee6f0e0f05	5b46e328-c306-4454-9fcb-87c021f4a18f	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
2b8d2ed8-d4a9-4e82-8c5a-6599171a560f	5b46e328-c306-4454-9fcb-87c021f4a18f	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
3362078d-6bd6-4195-ba83-f5d957c87eee	5b46e328-c306-4454-9fcb-87c021f4a18f	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
3bc025c5-db4c-47d7-930a-442588be45ae	5b46e328-c306-4454-9fcb-87c021f4a18f	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
8d63d8d3-cc65-4f69-8956-492ff17416ab	5b46e328-c306-4454-9fcb-87c021f4a18f	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
6b98ed7a-0f6a-4d7a-9fe3-4bd15e011fc2	5b46e328-c306-4454-9fcb-87c021f4a18f	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
20140e27-dcbc-4b32-8c1c-21692a269012	5b46e328-c306-4454-9fcb-87c021f4a18f	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
0949ad2b-5c5f-4ab3-8534-f72f694e86e5	5b46e328-c306-4454-9fcb-87c021f4a18f	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
5f932d3d-6aa2-41cf-a7b1-1d9ae849d714	5b46e328-c306-4454-9fcb-87c021f4a18f	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
f8a096ca-5cb7-4a7d-b193-a4847ed133c5	5b46e328-c306-4454-9fcb-87c021f4a18f	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
86e19efe-d107-47aa-9172-e08dcb080471	5b46e328-c306-4454-9fcb-87c021f4a18f	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
587f4d57-4295-44ac-b6b3-a587eea1020d	5b46e328-c306-4454-9fcb-87c021f4a18f	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
03dfb7f9-b736-483d-8c27-5205bf04009d	5b46e328-c306-4454-9fcb-87c021f4a18f	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
e5057982-75d3-45a1-9a52-0bfa63752ab3	5b46e328-c306-4454-9fcb-87c021f4a18f	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
d22707cf-92a9-4309-b393-c9b0053726fe	7b7775c6-784b-4a25-a982-4436e7198505	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
12a798af-080b-4f54-8d93-260fbc47c7e7	7b7775c6-784b-4a25-a982-4436e7198505	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
b7decd80-f99b-4442-b751-8545f5ae3ed1	7b7775c6-784b-4a25-a982-4436e7198505	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
f6fa9bf1-b717-4964-8076-41061b9719c7	7b7775c6-784b-4a25-a982-4436e7198505	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
11e39dfe-983b-4bf5-874a-37b4686d9ae5	7b7775c6-784b-4a25-a982-4436e7198505	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
54c429f1-dc0a-4dc2-84cd-e43934add589	7b7775c6-784b-4a25-a982-4436e7198505	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
cc074781-465b-48de-be88-0b5d90518d34	7b7775c6-784b-4a25-a982-4436e7198505	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
48fe2f41-59a2-4f97-ba79-429b3995f960	7b7775c6-784b-4a25-a982-4436e7198505	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
ea3da596-6bae-44ae-a515-fbc34ea10cfa	7b7775c6-784b-4a25-a982-4436e7198505	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
49724248-824b-4bff-b833-25c35dce7715	7b7775c6-784b-4a25-a982-4436e7198505	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
a5dd7d2b-9586-4132-a387-e7523aeaa007	7b7775c6-784b-4a25-a982-4436e7198505	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
565e1bd3-3fde-4edf-af15-08fa75855291	7b7775c6-784b-4a25-a982-4436e7198505	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
c081940e-c8b7-486a-b84e-bd11c70b61b5	7b7775c6-784b-4a25-a982-4436e7198505	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
a435d834-861b-444e-b8b6-8e4585116623	7b7775c6-784b-4a25-a982-4436e7198505	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
e1cc2bc9-6f26-4f6f-a803-1146dbdab6f7	7b7775c6-784b-4a25-a982-4436e7198505	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
cefc86d4-c1cb-42be-9426-c48a7221beb0	7b7775c6-784b-4a25-a982-4436e7198505	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
5b8dde0c-9ad2-439d-b7c6-cc58677b9b31	7b7775c6-784b-4a25-a982-4436e7198505	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
baaa319d-8e8e-4693-8890-1a80e874fcf0	7b7775c6-784b-4a25-a982-4436e7198505	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
3035215d-5b9d-4dfa-9d90-329108c48763	7b7775c6-784b-4a25-a982-4436e7198505	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
5993a1ff-b4c2-4737-b490-b29b12e126ef	7b7775c6-784b-4a25-a982-4436e7198505	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
9e407468-4110-4fa0-ba02-5d9ff9e608a4	23a2cc24-d621-463b-83c7-4079e33b2d69	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
8f4330c1-0a63-430d-8d59-bc90b1dc37ae	23a2cc24-d621-463b-83c7-4079e33b2d69	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
92d1aee4-f6da-4143-8d3a-b4e0efb96c49	23a2cc24-d621-463b-83c7-4079e33b2d69	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
0840edee-6b0f-41ab-8051-3c11ddbf4ba4	23a2cc24-d621-463b-83c7-4079e33b2d69	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
19e92579-1257-4644-a6c0-e3387c978a2b	23a2cc24-d621-463b-83c7-4079e33b2d69	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
9711ca31-95a5-416e-a1fb-b318c4bb5101	23a2cc24-d621-463b-83c7-4079e33b2d69	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
db171769-7220-46ff-b546-fff9c562feba	23a2cc24-d621-463b-83c7-4079e33b2d69	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
2d0f471d-f25f-4c97-b8c4-6919b5f2a22a	23a2cc24-d621-463b-83c7-4079e33b2d69	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
77a35a50-b40a-4bab-af60-b8203df76625	23a2cc24-d621-463b-83c7-4079e33b2d69	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
32059c02-f7dc-4a2e-9b19-f7ec950d6d4f	23a2cc24-d621-463b-83c7-4079e33b2d69	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
37d0509f-f103-43f3-b71b-0e3eee0233c6	23a2cc24-d621-463b-83c7-4079e33b2d69	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
caedd95e-1ca0-42dd-999a-7aafd1752edb	23a2cc24-d621-463b-83c7-4079e33b2d69	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
c5273774-2aa8-489d-af59-00983e3f3c76	23a2cc24-d621-463b-83c7-4079e33b2d69	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
1c795ff7-65ef-4b5f-a627-88e79e8ac762	23a2cc24-d621-463b-83c7-4079e33b2d69	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
65ec9b2a-393f-45a6-986e-6e13ab0462e4	23a2cc24-d621-463b-83c7-4079e33b2d69	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
9cb811d5-2bbd-4aed-882a-3e10b97f118d	23a2cc24-d621-463b-83c7-4079e33b2d69	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
f9cb26c1-4428-4a42-8687-dee04fecb7b4	23a2cc24-d621-463b-83c7-4079e33b2d69	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
cc6b848b-363a-46ec-a582-93fb75b73b51	23a2cc24-d621-463b-83c7-4079e33b2d69	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
a487ee3d-9857-4290-82b6-b958e53aedcc	23a2cc24-d621-463b-83c7-4079e33b2d69	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
878a3981-311d-4ae5-8115-f5e3c21f09c9	23a2cc24-d621-463b-83c7-4079e33b2d69	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
77757c85-a0d1-430b-a30f-91b314ec03d4	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
584d5283-8377-42e8-a41a-b80c2fca4c1f	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
948ac833-3679-4240-9eaf-290c9d23decf	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
3858d512-f9b3-44ea-b914-1b3c9dae729b	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
dde1b748-4b2a-478a-81c3-15e2ae4326ee	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
b8904f9f-b2b4-4990-8ddb-d18f2d32309d	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
ee6fafd9-7ac1-4d62-a5eb-a0014f05a3e2	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
19f31440-846d-4edc-a1d7-ef2a1644a042	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
8c732338-dca0-49ee-90cd-d3d4be645999	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
1e34794f-3800-4f90-9e41-bea602b72b3f	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
cdadac19-2a2f-4c6b-9410-9001eb85970d	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
5947350a-8352-41db-b08c-6d76b0572907	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
579199b3-3e75-4946-9565-a9499e003205	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
78411f0a-18b8-47dd-9db7-129bcada545c	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
45381f17-17db-46f4-9725-67f1d91dbd87	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
1e978809-8898-441a-9116-bb2f26aad138	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
a7380cfe-fb15-4eb1-9bda-0d047bcf7db4	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
1d6b4d87-f6c5-47e6-832c-09aae13ebbcf	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
99b3040c-53f5-402a-8399-3032ff6a88e6	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
bda562a2-9862-415e-af00-e45537178640	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
0dd5da24-3316-4801-8936-a85c25cbe610	6ca0280c-04d3-4615-8dce-04a677a2da42	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
1845f2dc-1b37-4118-9e4a-9a73501dd96b	6ca0280c-04d3-4615-8dce-04a677a2da42	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6ee2f87b-d5b7-4f92-8e08-e1d74d32a27f	6ca0280c-04d3-4615-8dce-04a677a2da42	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6c3b57e4-132a-4ef2-835b-f5f7fb970adf	6ca0280c-04d3-4615-8dce-04a677a2da42	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
c9480533-47b4-4fd0-9bce-d42637fd7505	6ca0280c-04d3-4615-8dce-04a677a2da42	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
58d9bc8d-960d-4825-848a-783bccf49800	6ca0280c-04d3-4615-8dce-04a677a2da42	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
52543dbf-6901-4e7e-95a7-a01f8dd0ef0b	6ca0280c-04d3-4615-8dce-04a677a2da42	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
d29d3720-7375-4bba-b71c-3b6b432a2f65	6ca0280c-04d3-4615-8dce-04a677a2da42	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
ba145094-8e3d-4c48-abd5-e4667847337f	6ca0280c-04d3-4615-8dce-04a677a2da42	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
d0f3d16d-1283-4c5f-b5de-c5babe484b93	6ca0280c-04d3-4615-8dce-04a677a2da42	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
130b047c-59a5-44a6-b826-70e190b49e4a	6ca0280c-04d3-4615-8dce-04a677a2da42	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
127e93b7-6165-44d4-9b83-ad85170d1c5e	6ca0280c-04d3-4615-8dce-04a677a2da42	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
0bb1ceae-774a-4d44-a1ca-04a3c2f4046f	6ca0280c-04d3-4615-8dce-04a677a2da42	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
40b87c27-b843-48f3-ae0b-7556227dea14	6ca0280c-04d3-4615-8dce-04a677a2da42	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
87089c1c-fee3-44a3-9830-4e7e1c78aae5	6ca0280c-04d3-4615-8dce-04a677a2da42	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
fa1543d9-4452-4553-8505-54b2335f469c	6ca0280c-04d3-4615-8dce-04a677a2da42	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
449f4333-aba9-4560-9308-f5e83ea69eb3	6ca0280c-04d3-4615-8dce-04a677a2da42	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
36be70ce-f7ed-47e1-9301-6af8e93d0eff	6ca0280c-04d3-4615-8dce-04a677a2da42	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
444fa4b7-757e-4714-8716-f2aed49ef384	6ca0280c-04d3-4615-8dce-04a677a2da42	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
1e374760-8a92-49df-be9c-7cc48056c4dd	6ca0280c-04d3-4615-8dce-04a677a2da42	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
bd8c1dc2-d15f-4039-b30c-a92992f74fe0	36bfec9f-ffbd-4853-b610-252421f84fdf	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
3faff821-78e4-4071-adf6-2b514a959ee3	36bfec9f-ffbd-4853-b610-252421f84fdf	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
26038ae9-aea6-498b-badf-8ffecf55df75	36bfec9f-ffbd-4853-b610-252421f84fdf	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
5f726477-90bc-44b2-9af6-9734ae6e8eb7	36bfec9f-ffbd-4853-b610-252421f84fdf	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
a8ada20f-60a5-41e8-852a-3ac9fbb4ed56	36bfec9f-ffbd-4853-b610-252421f84fdf	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
b122961f-5dca-488a-826d-92473d1ad63b	36bfec9f-ffbd-4853-b610-252421f84fdf	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
8ddc51ab-8045-4e2e-aae4-9ce3cbfe0ac9	36bfec9f-ffbd-4853-b610-252421f84fdf	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
14009699-c07c-4f81-848e-808e315061c9	36bfec9f-ffbd-4853-b610-252421f84fdf	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
86c52ec6-f109-458a-8e64-28e53934347f	36bfec9f-ffbd-4853-b610-252421f84fdf	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
40e96734-ec73-4999-b29e-fdebbcc38e2d	36bfec9f-ffbd-4853-b610-252421f84fdf	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
2508c0a6-3c90-4069-a0b0-027f0812495a	36bfec9f-ffbd-4853-b610-252421f84fdf	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
dc3a990f-336c-4b70-875c-10a071c0f39f	36bfec9f-ffbd-4853-b610-252421f84fdf	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
16ff5b36-36b0-4e1b-a054-08bfd0ed5b83	36bfec9f-ffbd-4853-b610-252421f84fdf	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
d8c426b3-e917-482a-bbfa-8f405345aea6	36bfec9f-ffbd-4853-b610-252421f84fdf	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
e5485f8d-31e0-43d1-b60d-03ede85baab1	36bfec9f-ffbd-4853-b610-252421f84fdf	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
917249fc-7f2d-4026-a908-b7038c1a7acb	36bfec9f-ffbd-4853-b610-252421f84fdf	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6dfd2da8-0287-4a95-baab-d2ae8e968987	36bfec9f-ffbd-4853-b610-252421f84fdf	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
f2e9ffae-4f47-47c6-9b3d-d50d96eb4099	36bfec9f-ffbd-4853-b610-252421f84fdf	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
b0b120d0-0034-44eb-b037-ad8d26468dfe	36bfec9f-ffbd-4853-b610-252421f84fdf	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
9a8a28f3-3798-4248-9094-583a0e8a4c07	36bfec9f-ffbd-4853-b610-252421f84fdf	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
9d3571db-e3ba-48b0-a23b-b179916973ba	297dfc10-2b90-46ba-a609-4f90eb6e2dee	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
3192393e-4069-448f-be2d-06372856b72c	297dfc10-2b90-46ba-a609-4f90eb6e2dee	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
d394822d-543c-4c0d-b8e7-bcce654583b2	297dfc10-2b90-46ba-a609-4f90eb6e2dee	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
fc7554df-2a39-4f43-ab6f-19dd3bfe5837	297dfc10-2b90-46ba-a609-4f90eb6e2dee	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
1aaea39e-c6fe-41f4-913a-026ae047259b	297dfc10-2b90-46ba-a609-4f90eb6e2dee	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
727e3c84-e530-45cb-bbef-7efad065aba9	297dfc10-2b90-46ba-a609-4f90eb6e2dee	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
967ce06c-1103-4983-8b0e-84dbd2b6d8fe	297dfc10-2b90-46ba-a609-4f90eb6e2dee	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
84cc2d36-e6e5-4906-8bb3-7443b433ec36	297dfc10-2b90-46ba-a609-4f90eb6e2dee	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
fe479961-30a1-4615-8217-8d2854bc4e41	297dfc10-2b90-46ba-a609-4f90eb6e2dee	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
2752eade-0cc7-4e06-8086-b21bd6c14073	297dfc10-2b90-46ba-a609-4f90eb6e2dee	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
ba8ccfec-f881-4dc6-b491-e992aed096da	297dfc10-2b90-46ba-a609-4f90eb6e2dee	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
e89bff2b-172a-4072-9ada-cd6e2f82cba8	297dfc10-2b90-46ba-a609-4f90eb6e2dee	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
7182d587-463d-437e-9551-7d669eecae8f	297dfc10-2b90-46ba-a609-4f90eb6e2dee	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
cc017027-038b-4040-9150-0f43c1bbb1b4	297dfc10-2b90-46ba-a609-4f90eb6e2dee	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
4c905c89-7f50-4caf-9ee7-ddf85797fc56	297dfc10-2b90-46ba-a609-4f90eb6e2dee	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
ecedcdeb-7bdb-4449-ada1-91ad2d37b92f	297dfc10-2b90-46ba-a609-4f90eb6e2dee	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
42a07da4-2eab-4382-a491-d7b0110c6303	297dfc10-2b90-46ba-a609-4f90eb6e2dee	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
0d219b9f-cfca-4f4a-af0e-99a1e71d4a4a	297dfc10-2b90-46ba-a609-4f90eb6e2dee	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
8ebd2bf1-22e8-493a-94e0-6b7c0940fb48	297dfc10-2b90-46ba-a609-4f90eb6e2dee	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
1372a5bf-d4df-4fe7-8139-614a819c4ffb	297dfc10-2b90-46ba-a609-4f90eb6e2dee	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
c8301ba2-e48e-4d32-85c2-eca62b024974	fdb18651-6ff0-4c50-b238-6932cf0e206f	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
ed016f74-3d51-4b08-bedf-0a572fb992f6	fdb18651-6ff0-4c50-b238-6932cf0e206f	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
e3047d57-159e-4211-9790-4a8ef7a8e0ab	fdb18651-6ff0-4c50-b238-6932cf0e206f	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
7a23dd05-b51d-40ec-b13f-b6419999ecd7	fdb18651-6ff0-4c50-b238-6932cf0e206f	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
ee03a3e9-68f8-47e6-91d7-798f1fc250f9	fdb18651-6ff0-4c50-b238-6932cf0e206f	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
01f53812-f60c-433f-8534-aaa245e09865	fdb18651-6ff0-4c50-b238-6932cf0e206f	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
81ec51fa-b32b-4ad3-b3d3-4f4ffdb9bc6a	fdb18651-6ff0-4c50-b238-6932cf0e206f	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
fe6992a4-315d-42b1-a748-91c73f08777a	fdb18651-6ff0-4c50-b238-6932cf0e206f	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
8f511738-79f9-4e65-b6a9-f133a0b30200	fdb18651-6ff0-4c50-b238-6932cf0e206f	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
aecdb3d4-8b1d-45e5-b740-bbb250f6bd1f	fdb18651-6ff0-4c50-b238-6932cf0e206f	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
750ef0be-1934-4944-8ccb-d75ef1f666b6	fdb18651-6ff0-4c50-b238-6932cf0e206f	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
4e9ffb6f-5405-408b-bfc8-956c5ec485b4	fdb18651-6ff0-4c50-b238-6932cf0e206f	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
fb74266e-1133-4cf7-bc96-fd488b89ed82	fdb18651-6ff0-4c50-b238-6932cf0e206f	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
5ad9d157-8698-407e-a98f-b148a180b282	fdb18651-6ff0-4c50-b238-6932cf0e206f	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
eee2c5b4-c4b9-43bf-94c7-954e96291525	fdb18651-6ff0-4c50-b238-6932cf0e206f	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
5b7ec0ea-accd-400a-9e5c-5fec6c8359b3	fdb18651-6ff0-4c50-b238-6932cf0e206f	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
936c7064-6e4c-4cb7-858b-589e7ab3b4d7	fdb18651-6ff0-4c50-b238-6932cf0e206f	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
a4ae380c-18e2-473e-8d14-f8008f0ab78c	fdb18651-6ff0-4c50-b238-6932cf0e206f	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
cbd0262b-d242-4ad1-8a4f-617bb439163d	fdb18651-6ff0-4c50-b238-6932cf0e206f	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
a7727c78-f37e-4217-95d0-f78c0b9dfd08	fdb18651-6ff0-4c50-b238-6932cf0e206f	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
435f90dd-d428-41b2-a3e1-8598289550c4	7dc05d74-75a0-43ee-8586-98654a60f51a	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
b7bd297c-7a31-4813-bb0d-07f3073ff674	7dc05d74-75a0-43ee-8586-98654a60f51a	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
a64afef1-5aae-4598-9228-740cdbbf5b84	7dc05d74-75a0-43ee-8586-98654a60f51a	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
0b3c2add-a4ce-455c-8446-46b9fedcf617	7dc05d74-75a0-43ee-8586-98654a60f51a	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
77a4c7c3-ab4d-4d79-aa76-1ff5697a450c	7dc05d74-75a0-43ee-8586-98654a60f51a	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
b42965ea-687e-4efd-8a94-26750d38979d	7dc05d74-75a0-43ee-8586-98654a60f51a	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
1a1e0fcb-64f1-4e87-9755-dc6974de62ab	7dc05d74-75a0-43ee-8586-98654a60f51a	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
937d898d-f78a-4e33-a798-8ff58bccb558	7dc05d74-75a0-43ee-8586-98654a60f51a	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
d8c94ff5-9d7e-4301-bc61-6254292e65d2	7dc05d74-75a0-43ee-8586-98654a60f51a	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
b75e53a8-c69f-4a04-8893-42599055da25	7dc05d74-75a0-43ee-8586-98654a60f51a	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
92e3a212-7b61-4ffa-b547-eeb0f6b69d1b	7dc05d74-75a0-43ee-8586-98654a60f51a	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
c6ac2e89-9c10-4f48-a889-143afe052cfb	7dc05d74-75a0-43ee-8586-98654a60f51a	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
77b875a5-a81e-4d57-b418-57125a3d074e	7dc05d74-75a0-43ee-8586-98654a60f51a	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
920a1b0f-77fb-481b-9d4e-df729c91ba34	7dc05d74-75a0-43ee-8586-98654a60f51a	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
07114163-f427-4c55-957a-5ae642fe5f60	7dc05d74-75a0-43ee-8586-98654a60f51a	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6cde6acd-32e3-44fb-b92a-83176438d71f	7dc05d74-75a0-43ee-8586-98654a60f51a	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
c2ae47e7-c2bc-45d8-8c08-9c9e7cbe567f	7dc05d74-75a0-43ee-8586-98654a60f51a	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
45a6095f-8fe5-4752-adf6-cdef37309435	7dc05d74-75a0-43ee-8586-98654a60f51a	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
03182803-1b7a-4715-b1f3-113c0c9eb162	7dc05d74-75a0-43ee-8586-98654a60f51a	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
a64ac865-ecb9-4bf9-a97c-c3ed3e9800f0	7dc05d74-75a0-43ee-8586-98654a60f51a	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
c98088c2-57fb-4c11-b5c8-ecfa36a53126	c62a867c-fa38-4694-a44e-3af9757b4ae9	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
7a2463e9-ef84-4cf3-81d6-fac340cad7c1	c62a867c-fa38-4694-a44e-3af9757b4ae9	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
4278693b-96ca-48f7-89a7-cd90e84c7927	c62a867c-fa38-4694-a44e-3af9757b4ae9	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
fa574460-5a1b-4e46-8c66-1ffdbf51e927	c62a867c-fa38-4694-a44e-3af9757b4ae9	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
045b2a79-8e6d-4793-b371-4f836da572ef	c62a867c-fa38-4694-a44e-3af9757b4ae9	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
9dba1757-ad82-45f7-94eb-0cf543dadb63	c62a867c-fa38-4694-a44e-3af9757b4ae9	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
f54c3805-4e4b-4c49-abcc-9bfbeec8e8c5	c62a867c-fa38-4694-a44e-3af9757b4ae9	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
33fe4d61-cc34-4c05-8579-8da8650fe600	c62a867c-fa38-4694-a44e-3af9757b4ae9	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
811301a9-09a4-41bf-baba-6a67e62f2edf	c62a867c-fa38-4694-a44e-3af9757b4ae9	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
5d5417ec-7d54-447c-8d59-5ca1b2038764	c62a867c-fa38-4694-a44e-3af9757b4ae9	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
85588f3b-3015-42b3-ae36-3e0a12fd5f7a	c62a867c-fa38-4694-a44e-3af9757b4ae9	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
8f16fb02-468e-4565-982d-47142913c758	c62a867c-fa38-4694-a44e-3af9757b4ae9	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
cfb38909-43f6-4be5-ac6a-c02d21a961d6	c62a867c-fa38-4694-a44e-3af9757b4ae9	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
94ebfa73-337e-4500-b78f-b37ee35eac94	c62a867c-fa38-4694-a44e-3af9757b4ae9	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
33f87def-15e2-4cea-a724-5cb4a2144f87	c62a867c-fa38-4694-a44e-3af9757b4ae9	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
201e08ec-0413-48a4-a9f4-78d43ccb2c91	c62a867c-fa38-4694-a44e-3af9757b4ae9	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
5d337445-395d-4467-b2a6-07b5d36f0eed	c62a867c-fa38-4694-a44e-3af9757b4ae9	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
ff0da65e-1e3d-4018-9209-25a4796e7073	c62a867c-fa38-4694-a44e-3af9757b4ae9	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
47d216fd-6348-4a0b-8ffa-4f71153ed38d	c62a867c-fa38-4694-a44e-3af9757b4ae9	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
52d6f8ef-4092-422e-ac1b-c4dd0d7b3176	c62a867c-fa38-4694-a44e-3af9757b4ae9	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
f860f288-09b5-4699-9ebe-8211a5816598	b966bff4-2b35-44dc-a8d9-2952942045b2	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
4708afad-1e8b-42b5-ab64-c8a14cd462e8	b966bff4-2b35-44dc-a8d9-2952942045b2	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
bb0089c5-9c35-40ee-b291-c3abd2a4657a	b966bff4-2b35-44dc-a8d9-2952942045b2	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
3b63b79b-3e51-4339-b769-3f3b620895b9	b966bff4-2b35-44dc-a8d9-2952942045b2	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
e6449127-241b-4bb1-8db3-8b0dbb6f4e0c	b966bff4-2b35-44dc-a8d9-2952942045b2	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
48bd87f6-6609-44fe-9eae-28726bee4a33	b966bff4-2b35-44dc-a8d9-2952942045b2	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
c19e450d-fd2c-4a3d-bbdd-4a911ebf3f83	b966bff4-2b35-44dc-a8d9-2952942045b2	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
3a3ca021-a8af-4080-8772-def0716eaa81	b966bff4-2b35-44dc-a8d9-2952942045b2	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
815fa76a-ee5b-4797-9187-b498ad6c6f52	b966bff4-2b35-44dc-a8d9-2952942045b2	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
f2943954-b73e-4704-8a7b-a3c48fe90863	b966bff4-2b35-44dc-a8d9-2952942045b2	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
258736fc-a6b4-4627-88a8-f6c700c9c7d6	b966bff4-2b35-44dc-a8d9-2952942045b2	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
b401fc09-c223-4a40-88e5-97b6e8e0965f	b966bff4-2b35-44dc-a8d9-2952942045b2	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
b73c3190-01c3-4fc4-a43d-24658cd0220a	b966bff4-2b35-44dc-a8d9-2952942045b2	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
de028a82-17e8-466a-b3b5-a15c1cb7ce8a	b966bff4-2b35-44dc-a8d9-2952942045b2	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6396f3ce-8ac7-4982-8ebc-3d51d387f02e	b966bff4-2b35-44dc-a8d9-2952942045b2	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
1f222468-b910-4f1e-92b2-3c4c9fef3560	b966bff4-2b35-44dc-a8d9-2952942045b2	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
204afaa1-f376-4648-bdde-11b7e178748c	b966bff4-2b35-44dc-a8d9-2952942045b2	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
7443002d-3d32-406c-a0e4-2517b19921af	b966bff4-2b35-44dc-a8d9-2952942045b2	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
d181bc69-6afa-4a57-b186-58a5c52f58cc	b966bff4-2b35-44dc-a8d9-2952942045b2	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
b7fa36c6-7681-4f5b-a2c8-1afec8faffbf	b966bff4-2b35-44dc-a8d9-2952942045b2	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
6002ce86-f6f4-4d18-ad05-67eec88039b9	80863d7d-473f-486c-b513-6eeb60183540	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
0c553f8d-219c-4178-be9e-e23dd63737ef	80863d7d-473f-486c-b513-6eeb60183540	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
3782bd32-9f24-449f-b751-9bdd48eb0223	80863d7d-473f-486c-b513-6eeb60183540	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
337ad43d-ec8e-418f-9a10-355b02c5f5a7	80863d7d-473f-486c-b513-6eeb60183540	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
de839020-8666-4c6b-8abb-0076e4fcde8a	80863d7d-473f-486c-b513-6eeb60183540	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
c1a2f410-1e61-4612-ae6d-efabfd8aecdd	80863d7d-473f-486c-b513-6eeb60183540	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
61462267-0a7e-4445-9668-172dafe34a9f	80863d7d-473f-486c-b513-6eeb60183540	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
4533b616-dfb1-4b1f-ab14-c60130d04a27	80863d7d-473f-486c-b513-6eeb60183540	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
5fc3ce4e-799a-41d0-ac6e-974ac5d744be	80863d7d-473f-486c-b513-6eeb60183540	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
7b88aa6d-01b4-4505-95ea-66dc255fe2e1	80863d7d-473f-486c-b513-6eeb60183540	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
b96c0b4d-2435-4762-9b72-5f0cdaa80840	80863d7d-473f-486c-b513-6eeb60183540	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
376cb87d-7287-47d1-ab90-04edb48b5e59	80863d7d-473f-486c-b513-6eeb60183540	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
cca1e8b8-f6b5-489e-9904-68cbf714ea78	80863d7d-473f-486c-b513-6eeb60183540	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
f8843c6f-4fa5-410c-a29b-0c3d276fd0a5	80863d7d-473f-486c-b513-6eeb60183540	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
e39ea6a6-7a67-4275-8219-097808f79f92	80863d7d-473f-486c-b513-6eeb60183540	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
4cd2a913-2c43-48c1-99ef-51f126fcd35b	80863d7d-473f-486c-b513-6eeb60183540	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
4c971b7a-7a41-4f88-a96b-bd94b73bb049	80863d7d-473f-486c-b513-6eeb60183540	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
684430d0-b042-4f44-8325-a50ad60e469b	80863d7d-473f-486c-b513-6eeb60183540	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
21a240e7-928c-4522-bb5a-08543d78dc7d	80863d7d-473f-486c-b513-6eeb60183540	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
c93fd399-c0da-43f7-b3e4-3a577f212934	80863d7d-473f-486c-b513-6eeb60183540	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
aa6223f0-c69a-488d-9761-89161d170cab	ede64228-ecaa-49c0-afe4-25aac20d18e7	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6b3d913f-a0b6-490e-95d2-05bd6f162571	ede64228-ecaa-49c0-afe4-25aac20d18e7	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
0a5dc6ca-3c51-43c9-b487-bdc12eefdfe1	ede64228-ecaa-49c0-afe4-25aac20d18e7	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
06fc4840-f807-4215-a791-b4570254bc74	ede64228-ecaa-49c0-afe4-25aac20d18e7	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
bb6feae5-c167-4622-993c-89df7ee89fc8	ede64228-ecaa-49c0-afe4-25aac20d18e7	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
405faa90-5caa-4f6b-bf98-71552be99902	ede64228-ecaa-49c0-afe4-25aac20d18e7	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
deef4038-353e-43d5-855b-e4ed46520c81	ede64228-ecaa-49c0-afe4-25aac20d18e7	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
4cd4c136-d44e-47b5-8d0b-2801c8aff489	ede64228-ecaa-49c0-afe4-25aac20d18e7	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
d0dedd76-dd7b-4f7b-9cec-1c2f99baeaca	ede64228-ecaa-49c0-afe4-25aac20d18e7	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
c4505ec9-b7bf-4167-90e3-44e320b61a0a	ede64228-ecaa-49c0-afe4-25aac20d18e7	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
8fc96aa9-747f-482e-970a-8b2b64c6fe70	ede64228-ecaa-49c0-afe4-25aac20d18e7	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
49a5170a-2240-46a9-aab2-5dc279beba67	ede64228-ecaa-49c0-afe4-25aac20d18e7	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
d18f7744-bfa0-47c2-8678-b4cb20a892d7	ede64228-ecaa-49c0-afe4-25aac20d18e7	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
fbb76105-4491-47e7-a007-59887ff10ed5	ede64228-ecaa-49c0-afe4-25aac20d18e7	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
31de165b-9652-4992-acd6-944aa877300a	ede64228-ecaa-49c0-afe4-25aac20d18e7	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
a9df398e-9197-49c1-ab7e-2311d1846505	ede64228-ecaa-49c0-afe4-25aac20d18e7	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
f52768ee-ccff-4e5e-9cc3-53797a56c056	ede64228-ecaa-49c0-afe4-25aac20d18e7	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
af354ac1-6043-405a-b0f3-1075e062b226	ede64228-ecaa-49c0-afe4-25aac20d18e7	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
2da72f10-b328-4461-88ac-029ba5d58e32	ede64228-ecaa-49c0-afe4-25aac20d18e7	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
ddc6ae99-5e84-49e0-82db-3b2b1078f3d8	ede64228-ecaa-49c0-afe4-25aac20d18e7	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
c2af4a56-6126-47f8-a001-dbcb501d17bd	0a247341-7752-4cc1-9d81-a27e482a6659	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
f7a0e3a4-9e7e-4cb9-8ac0-1324c1ef0b17	0a247341-7752-4cc1-9d81-a27e482a6659	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
ba109c45-c7d3-4d4b-9ecd-24b6b5e3d013	0a247341-7752-4cc1-9d81-a27e482a6659	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
8d7e579a-a835-4edb-b36f-5062714fa8ab	0a247341-7752-4cc1-9d81-a27e482a6659	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
25b264c7-1a1a-4b6d-a25a-b00408feacc3	0a247341-7752-4cc1-9d81-a27e482a6659	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
2af9ff0c-7b8c-44f2-9146-64468c173389	0a247341-7752-4cc1-9d81-a27e482a6659	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
b176aab0-59f0-4a01-96ea-78716381c606	0a247341-7752-4cc1-9d81-a27e482a6659	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
453bcbef-d5d3-40a1-8f0a-e3ad12f50f99	0a247341-7752-4cc1-9d81-a27e482a6659	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
637b9942-4449-4868-8bc6-257b67ba8277	0a247341-7752-4cc1-9d81-a27e482a6659	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
fc6fbb53-6f19-4e90-b104-01404ca2e93b	0a247341-7752-4cc1-9d81-a27e482a6659	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
795c984e-9e59-4ab1-b0f6-b93a84ff92ac	0a247341-7752-4cc1-9d81-a27e482a6659	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
cbfc6752-901a-412c-8ce0-924d12042c48	0a247341-7752-4cc1-9d81-a27e482a6659	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
518ffcfa-1de6-4a5b-a797-974ba956edd4	0a247341-7752-4cc1-9d81-a27e482a6659	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
27f6b051-3347-486f-9373-489255138aa5	0a247341-7752-4cc1-9d81-a27e482a6659	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
41b72edd-e1e7-487e-b4d8-7c10b6281263	0a247341-7752-4cc1-9d81-a27e482a6659	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6a64f594-14b0-4712-b60b-d1015eae6968	0a247341-7752-4cc1-9d81-a27e482a6659	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
a9c6e2a1-36aa-44e6-a148-449624632402	0a247341-7752-4cc1-9d81-a27e482a6659	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
e17ef307-a4a3-4e09-a9f7-05fc51615fca	0a247341-7752-4cc1-9d81-a27e482a6659	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
189cd870-fd15-43de-a5c1-6b9b5e1a0ebe	0a247341-7752-4cc1-9d81-a27e482a6659	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
5ea1f28c-5d29-43b3-978e-8b9a010d5344	0a247341-7752-4cc1-9d81-a27e482a6659	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
ccf2efba-2849-4f98-a832-f4b99b0273dd	bc141a47-14b0-4d1e-8418-4f486b0d8576	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
a1250e87-f764-43a4-9a79-3f4ac58b2a34	bc141a47-14b0-4d1e-8418-4f486b0d8576	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
15b447ee-5624-45fa-8789-a8541be6e50e	bc141a47-14b0-4d1e-8418-4f486b0d8576	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
a26e704e-df9d-4c1f-bece-ecf6e728bfbe	bc141a47-14b0-4d1e-8418-4f486b0d8576	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
53aa652b-75ce-4e42-8890-c9bfe2a9066d	bc141a47-14b0-4d1e-8418-4f486b0d8576	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
ea33c8ed-6e98-44cf-9690-a03e1e5a9c36	bc141a47-14b0-4d1e-8418-4f486b0d8576	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
743ca51f-aac2-4ffc-82ff-14cd74cdd9f9	bc141a47-14b0-4d1e-8418-4f486b0d8576	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
ed9da352-10d1-4a76-858e-43b84b636d79	bc141a47-14b0-4d1e-8418-4f486b0d8576	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
a664d134-5217-41ba-bccd-4ba82360a083	bc141a47-14b0-4d1e-8418-4f486b0d8576	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
02f67495-056b-4ca8-b839-1f3421823649	bc141a47-14b0-4d1e-8418-4f486b0d8576	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
52ff8240-2a8d-4e5e-a4a8-f9a86d986f30	bc141a47-14b0-4d1e-8418-4f486b0d8576	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
3396d42c-6400-4c82-986a-b4553cf24355	bc141a47-14b0-4d1e-8418-4f486b0d8576	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
a57a5270-a64e-47e0-b100-74cf211eb295	bc141a47-14b0-4d1e-8418-4f486b0d8576	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6534daf8-9bd8-493a-b070-3a8b323db39d	bc141a47-14b0-4d1e-8418-4f486b0d8576	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
989bf56b-ea88-44e7-b206-1faf65f9f0e6	bc141a47-14b0-4d1e-8418-4f486b0d8576	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
882ba9c2-e7bd-446d-a8b5-77c1be4b52e4	bc141a47-14b0-4d1e-8418-4f486b0d8576	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
33135bed-7216-49c8-afc5-bd0f9847b067	bc141a47-14b0-4d1e-8418-4f486b0d8576	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
434e961a-9674-453e-9add-37f514567124	bc141a47-14b0-4d1e-8418-4f486b0d8576	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
bef53584-6345-4910-ad2e-c35a028d9e0f	bc141a47-14b0-4d1e-8418-4f486b0d8576	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
2e0e75a6-bcfc-4af7-bf98-207b3d7a905a	bc141a47-14b0-4d1e-8418-4f486b0d8576	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
dd8f4931-2c58-420d-bcc8-5f95081061bc	ad0f5daf-710c-4589-b380-28a8e61beb02	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
7cbb1089-e462-427a-90e8-3d252d5ecc97	ad0f5daf-710c-4589-b380-28a8e61beb02	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
9d11ec84-d60d-4e1c-bdf0-ea9627859a3c	ad0f5daf-710c-4589-b380-28a8e61beb02	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
618e7963-5285-4a7f-9c35-c0957560df10	ad0f5daf-710c-4589-b380-28a8e61beb02	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
eafbbc7b-a4bc-4603-96c8-9e267224d7f3	ad0f5daf-710c-4589-b380-28a8e61beb02	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
3f476ed3-6dd6-40b9-83f5-3d6a55732b08	ad0f5daf-710c-4589-b380-28a8e61beb02	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
7d909631-98f6-473d-b4da-a0964b2a9f63	ad0f5daf-710c-4589-b380-28a8e61beb02	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
56e37349-68f1-48c3-b539-31ed0ef19132	ad0f5daf-710c-4589-b380-28a8e61beb02	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
abcdf33f-a08f-4294-9005-6c60cdc0c360	ad0f5daf-710c-4589-b380-28a8e61beb02	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
e05978d1-2461-4ed0-b07a-7b3e3014f7b1	ad0f5daf-710c-4589-b380-28a8e61beb02	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
5ba0f832-3955-42a1-bc56-a1198fd779ae	ad0f5daf-710c-4589-b380-28a8e61beb02	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
f8a29872-2528-49aa-adec-1e1549553c35	ad0f5daf-710c-4589-b380-28a8e61beb02	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
b986fbd4-8f98-48f1-a86b-eb044dccc602	ad0f5daf-710c-4589-b380-28a8e61beb02	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6fc8cfd0-6298-4886-83e6-f7635acb28ca	ad0f5daf-710c-4589-b380-28a8e61beb02	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
ed35f3ea-0976-4db4-89a0-35f42bd2ff52	ad0f5daf-710c-4589-b380-28a8e61beb02	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
f90451df-73e7-463f-90be-ee2362b131fb	ad0f5daf-710c-4589-b380-28a8e61beb02	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
5ff86f58-665b-458d-9754-2c7c2d561460	ad0f5daf-710c-4589-b380-28a8e61beb02	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
7b9a3cab-e9ef-44ae-b8e6-0f470a2cd7b4	ad0f5daf-710c-4589-b380-28a8e61beb02	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
a7d307ee-c8ad-495f-adff-3969da5f1bdf	ad0f5daf-710c-4589-b380-28a8e61beb02	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
8abf36a8-cc1b-4b7d-80dc-248dc0f2e308	ad0f5daf-710c-4589-b380-28a8e61beb02	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
5b0a6ba1-bb48-40d5-b6cc-c092e3197c85	d0110aa9-d621-4b91-8405-8a3cff85eac6	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
c24052f4-2e3c-4232-b422-bd0ab50d4a69	d0110aa9-d621-4b91-8405-8a3cff85eac6	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
2e0dbbd3-078f-4e23-8267-bb9f0945b767	d0110aa9-d621-4b91-8405-8a3cff85eac6	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
f597fbff-f4a5-4930-aa72-285a3a214407	d0110aa9-d621-4b91-8405-8a3cff85eac6	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
3ab69322-86d4-4cb4-b037-03c623cc943e	d0110aa9-d621-4b91-8405-8a3cff85eac6	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
01237d98-1b09-4ab3-89a2-d956ab793277	d0110aa9-d621-4b91-8405-8a3cff85eac6	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
303f1703-ab91-49e0-a62a-4cdefbbd189a	d0110aa9-d621-4b91-8405-8a3cff85eac6	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
db8e1457-899c-44fb-99eb-2fda1539e957	d0110aa9-d621-4b91-8405-8a3cff85eac6	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
1bfc279e-8e25-4268-bacb-cdc665fdba79	d0110aa9-d621-4b91-8405-8a3cff85eac6	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
675c8d86-9faf-4838-a803-726a2406ade4	d0110aa9-d621-4b91-8405-8a3cff85eac6	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
80ddec88-0b7f-49d9-8f59-46055295d058	d0110aa9-d621-4b91-8405-8a3cff85eac6	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
c9147633-bba6-4b34-a1a2-b003487d9da0	d0110aa9-d621-4b91-8405-8a3cff85eac6	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
49d765bc-1389-454a-a207-48d84201e957	d0110aa9-d621-4b91-8405-8a3cff85eac6	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
36a1a18e-c6fe-4350-99a9-6d3160a98b78	d0110aa9-d621-4b91-8405-8a3cff85eac6	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
a932fb35-8737-48be-b5b2-27c8c64790c4	d0110aa9-d621-4b91-8405-8a3cff85eac6	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
968842e4-58d3-4793-88d3-5d5854edbd1f	d0110aa9-d621-4b91-8405-8a3cff85eac6	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
6af669b6-ea97-4465-99f4-0375706a8f2a	d0110aa9-d621-4b91-8405-8a3cff85eac6	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
56ee9540-0cc1-4fe3-b503-17734a60dce4	d0110aa9-d621-4b91-8405-8a3cff85eac6	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
bb885a77-db4f-4ab6-87d5-56063f5e810f	d0110aa9-d621-4b91-8405-8a3cff85eac6	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
3633731a-a248-4909-b397-0f9f1f1fc6c6	d0110aa9-d621-4b91-8405-8a3cff85eac6	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
4912804f-370a-4855-a9bc-94a1708534df	6caebd8c-1d89-4656-957b-7f91e036b116	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
31bd1bb4-6d86-4a51-b8ed-d88e45b6d576	6caebd8c-1d89-4656-957b-7f91e036b116	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
05163ee6-a85e-4763-bd32-a185d3f37d76	6caebd8c-1d89-4656-957b-7f91e036b116	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
4a37042b-19a9-4071-a1e1-5a8ea2513bc0	6caebd8c-1d89-4656-957b-7f91e036b116	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
cb03af0c-7bea-4647-ba55-ea2575198337	6caebd8c-1d89-4656-957b-7f91e036b116	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
239c521b-4c7a-49be-8682-858f13c3dd50	6caebd8c-1d89-4656-957b-7f91e036b116	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
d98523d9-4ef9-4818-bdcc-baefd69fb61e	6caebd8c-1d89-4656-957b-7f91e036b116	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
5aae9609-a94a-4e2a-b53f-52981412cfc8	6caebd8c-1d89-4656-957b-7f91e036b116	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
738ca91b-b91d-4afd-9c0b-0d05af38d3b4	6caebd8c-1d89-4656-957b-7f91e036b116	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
a551a14d-4164-44a7-a9fd-6d6c6fba72a4	6caebd8c-1d89-4656-957b-7f91e036b116	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
33b47e9a-1f22-412b-9ebd-ece6bed3a3f6	6caebd8c-1d89-4656-957b-7f91e036b116	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
8d0555b6-c64d-4184-b1f2-4571672d0920	6caebd8c-1d89-4656-957b-7f91e036b116	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
e18531fe-5b26-4612-b33b-12a8c446ce74	6caebd8c-1d89-4656-957b-7f91e036b116	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
806d100a-f776-4671-aa76-cc7a373f2149	6caebd8c-1d89-4656-957b-7f91e036b116	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
88f1030d-1d6e-4dd4-aef9-2422f8431cab	6caebd8c-1d89-4656-957b-7f91e036b116	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
13dd0312-d490-4604-a335-e9c805955b69	6caebd8c-1d89-4656-957b-7f91e036b116	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
2198a5a8-49d6-4b74-9404-c70757513bcd	6caebd8c-1d89-4656-957b-7f91e036b116	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
babee933-ae48-4cc5-87dd-d49329d19149	6caebd8c-1d89-4656-957b-7f91e036b116	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
b65db6b3-c111-4a25-b2ea-8daa47799ffa	6caebd8c-1d89-4656-957b-7f91e036b116	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
4c737de7-d0de-4a5b-9c26-64fb0308919d	6caebd8c-1d89-4656-957b-7f91e036b116	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
0ed9b4fe-2899-41a9-8015-94c66802421d	40f9807b-4f8b-4d94-b8fb-4523259a5513	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
9d3cd949-f380-4e68-8b26-ab93a55f9031	40f9807b-4f8b-4d94-b8fb-4523259a5513	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
9ca21324-5b23-40fc-a568-6e16e566b66d	40f9807b-4f8b-4d94-b8fb-4523259a5513	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
9bb604f9-c506-4356-8df3-e68809a186e0	40f9807b-4f8b-4d94-b8fb-4523259a5513	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
5db900a0-34c0-4567-846e-119462d1d160	40f9807b-4f8b-4d94-b8fb-4523259a5513	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
747f3dd6-5abf-451f-9c01-423e92dab56f	40f9807b-4f8b-4d94-b8fb-4523259a5513	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
4ea3ffcf-9ea7-4870-996a-726f9131beb3	40f9807b-4f8b-4d94-b8fb-4523259a5513	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
a0310644-14b1-475e-928f-0336d1c2266f	40f9807b-4f8b-4d94-b8fb-4523259a5513	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
988e890b-2dd4-4c5f-80d5-7c2e05169a98	40f9807b-4f8b-4d94-b8fb-4523259a5513	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
5c6753fd-4bf0-4b6e-95f3-085c7009c338	40f9807b-4f8b-4d94-b8fb-4523259a5513	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
93c85dbd-a760-4416-80e8-d49282fc5345	40f9807b-4f8b-4d94-b8fb-4523259a5513	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
54f2eb03-d0c0-4f7d-8376-53a08c3ee088	40f9807b-4f8b-4d94-b8fb-4523259a5513	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
0d399f0d-ed52-49cc-924b-6f1a880a239d	40f9807b-4f8b-4d94-b8fb-4523259a5513	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
b71da711-0402-42a3-a512-9322b75a1b2a	40f9807b-4f8b-4d94-b8fb-4523259a5513	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
cf46608a-5e28-4132-b4fc-2ba27a6875df	40f9807b-4f8b-4d94-b8fb-4523259a5513	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
4382e3cc-1071-4c41-8d19-05861b6d6843	40f9807b-4f8b-4d94-b8fb-4523259a5513	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
9f4b8439-48a9-407b-a9ab-8751913be7a9	40f9807b-4f8b-4d94-b8fb-4523259a5513	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
ee8025c0-11ba-4f20-859e-1322479eee6a	40f9807b-4f8b-4d94-b8fb-4523259a5513	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
fcfe78d2-17fc-49c4-996b-a083726de2c8	40f9807b-4f8b-4d94-b8fb-4523259a5513	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
0a60b06a-9129-45de-909d-7e7f7643ab67	40f9807b-4f8b-4d94-b8fb-4523259a5513	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
42085f6f-2c03-4d0e-97f0-f4159fd0c9d7	f1ab5868-4dbc-43d2-903f-6a3d809becd5	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
82f91a78-16eb-4dae-a483-035b642dbe49	f1ab5868-4dbc-43d2-903f-6a3d809becd5	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
9d0ac567-193c-460f-8f43-b6f31abebd3f	f1ab5868-4dbc-43d2-903f-6a3d809becd5	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
b375da0c-b924-4252-9aba-bf48a19f867c	f1ab5868-4dbc-43d2-903f-6a3d809becd5	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
26a97797-e6b9-42d8-8ad7-07829b13090c	f1ab5868-4dbc-43d2-903f-6a3d809becd5	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
515361ef-9e42-469e-aa67-799fd263dcdb	f1ab5868-4dbc-43d2-903f-6a3d809becd5	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
0a333a56-0cbc-49e7-90bf-07c3e4405f71	f1ab5868-4dbc-43d2-903f-6a3d809becd5	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
2bbdedff-3371-4d69-bd10-4049ca6f557c	f1ab5868-4dbc-43d2-903f-6a3d809becd5	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
9a3ba0c0-fb9d-4726-b992-df0e2f5e227b	f1ab5868-4dbc-43d2-903f-6a3d809becd5	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
4476a422-7d76-4e84-85e8-047d91098735	f1ab5868-4dbc-43d2-903f-6a3d809becd5	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
3348567d-65d9-4b01-8b56-1c85792e7ab9	f1ab5868-4dbc-43d2-903f-6a3d809becd5	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
bc878e80-84e0-464e-b574-5ed58dd806bf	f1ab5868-4dbc-43d2-903f-6a3d809becd5	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
5f546b0e-b3c0-470b-9576-75e5b1ebc51f	f1ab5868-4dbc-43d2-903f-6a3d809becd5	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
806d2a5d-1b36-4b49-9f3b-50d56dde2542	f1ab5868-4dbc-43d2-903f-6a3d809becd5	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
54292c33-0c2b-457c-9b0d-68f4c3c5c626	f1ab5868-4dbc-43d2-903f-6a3d809becd5	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
71caec1d-0e5d-4c04-b495-494489d9e360	f1ab5868-4dbc-43d2-903f-6a3d809becd5	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
8cd9285c-a62c-4a67-ad42-54e4deb99c77	f1ab5868-4dbc-43d2-903f-6a3d809becd5	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
da401376-1948-4c09-bd7b-6c97feddedc2	f1ab5868-4dbc-43d2-903f-6a3d809becd5	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
a52bae66-6099-47c8-95de-8507c26a1fd8	f1ab5868-4dbc-43d2-903f-6a3d809becd5	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
bbea4ec5-ce78-426d-8da7-73ec3e5a0166	f1ab5868-4dbc-43d2-903f-6a3d809becd5	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
93889ed8-be98-414b-a831-0f100d8e1678	01ff3998-0aec-4109-82c8-b1be3742d0d3	A	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
cf6994d6-ebdb-4c91-b727-481030f1d223	01ff3998-0aec-4109-82c8-b1be3742d0d3	A	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
aa5bc397-6e9e-4fef-97b6-865cddd59690	01ff3998-0aec-4109-82c8-b1be3742d0d3	B	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
dc560b7c-a921-40a0-aac6-ea50edb625ae	01ff3998-0aec-4109-82c8-b1be3742d0d3	B	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
d2986195-cc69-44b2-9265-6a534533ac2a	01ff3998-0aec-4109-82c8-b1be3742d0d3	C	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
d5378eeb-5de2-42e9-8bc2-07f696bb3756	01ff3998-0aec-4109-82c8-b1be3742d0d3	C	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
54f6f53c-839d-4777-b915-267851a46a64	01ff3998-0aec-4109-82c8-b1be3742d0d3	D	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
f132d941-b8d9-4130-8ab5-3ff5ff963fa8	01ff3998-0aec-4109-82c8-b1be3742d0d3	D	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
bb1f5156-b349-47a3-98b0-eeb4fec6973a	01ff3998-0aec-4109-82c8-b1be3742d0d3	E	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
e1496ad3-abd9-4bfe-8883-c6c124b81583	01ff3998-0aec-4109-82c8-b1be3742d0d3	E	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
9556c4f7-31aa-4b33-83b8-ef89eddac9d1	01ff3998-0aec-4109-82c8-b1be3742d0d3	F	1	5	22f67c63-bc15-4006-8bd3-0ab86720b908
ff25e04e-bc3b-4b05-882e-7ec431a116ac	01ff3998-0aec-4109-82c8-b1be3742d0d3	F	6	10	22f67c63-bc15-4006-8bd3-0ab86720b908
3571a47c-09a1-4e8e-b9ae-272320c52c43	01ff3998-0aec-4109-82c8-b1be3742d0d3	G	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
7d897564-0bfb-4428-8734-eb444f4a1319	01ff3998-0aec-4109-82c8-b1be3742d0d3	G	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
27d24d3d-3e83-4096-925f-be08da2d963f	01ff3998-0aec-4109-82c8-b1be3742d0d3	H	1	5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
4460a261-448e-40bd-aada-9a3c6e783f7f	01ff3998-0aec-4109-82c8-b1be3742d0d3	H	6	10	b9f40ce8-06cb-4a3b-b033-5929f75ee39e
14e0e987-df25-4833-9db4-e773ef2bf246	01ff3998-0aec-4109-82c8-b1be3742d0d3	I	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
e23066f5-f2e0-4c0e-a350-0497dbe1af7d	01ff3998-0aec-4109-82c8-b1be3742d0d3	I	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
e289e7f4-c26d-45e9-8050-e63d1ce3bf4a	01ff3998-0aec-4109-82c8-b1be3742d0d3	J	1	2	5ddd37ba-17a9-4e23-812a-8545989f913e
47c34416-a0a4-4a0d-8cf0-1368993e404c	01ff3998-0aec-4109-82c8-b1be3742d0d3	J	3	4	5ddd37ba-17a9-4e23-812a-8545989f913e
147f390e-3434-4b47-b060-40f3af44e7bf	67746a7f-9a3e-4066-b7ac-965f8012ebe0	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
a9804e6d-d408-4e36-8678-1748e9c3e2d0	67746a7f-9a3e-4066-b7ac-965f8012ebe0	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
a15f0e33-8689-44f3-a378-89fbc0f3bb58	67746a7f-9a3e-4066-b7ac-965f8012ebe0	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
495104cf-43ae-424c-b6e0-0f0da5bad6df	67746a7f-9a3e-4066-b7ac-965f8012ebe0	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
91c89885-1e71-41cb-8902-d9af244a0efa	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
c0322fec-0ce5-4eda-bb81-34bcb768f5a9	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
49b5fb63-4853-47fd-87b7-e4b993d5062c	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
b27cca90-d1cc-4648-8265-058a45e00b6e	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
175c3390-f98b-47da-9b24-e769d97afa32	7f5da690-5f42-4dff-8b91-2a62900b4402	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
83d115d2-715d-4c21-8994-ca49cc83a580	7f5da690-5f42-4dff-8b91-2a62900b4402	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
00d5c8fa-e237-4f65-b3be-c5c305abbbbd	7f5da690-5f42-4dff-8b91-2a62900b4402	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
dd4461ed-0fc0-42ae-ac17-f42a35d25810	7f5da690-5f42-4dff-8b91-2a62900b4402	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
e03e94e7-d7ad-4991-9e07-d3f4250b7dae	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
aa5b54f6-8a83-4a12-8661-6668e35e34f3	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
77199532-2459-4bb2-8368-e3fe70e8ccd3	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
ba5ade8f-f65e-4865-a764-a561373c5da0	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
4cabe4cc-a0de-4ecd-9d3f-f7f1dc2c221b	aef42a98-9872-4085-9f7f-211d132b11ec	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
8a156e79-dce9-4c8f-8234-622db3dffd6f	aef42a98-9872-4085-9f7f-211d132b11ec	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
1be086ba-037d-4aed-bf33-d3e93da94a0b	aef42a98-9872-4085-9f7f-211d132b11ec	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
956af976-a007-4ea8-98da-42f728ca4e24	aef42a98-9872-4085-9f7f-211d132b11ec	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
2701c7e9-be74-4007-a128-129927195864	88aaf4c6-9e72-4375-a597-ceaa7e655726	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
4cd0d323-2a49-47d9-a6fe-a6457fca5e0b	88aaf4c6-9e72-4375-a597-ceaa7e655726	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
f36ffe1b-98ca-4227-9931-35f1b09a2b3e	88aaf4c6-9e72-4375-a597-ceaa7e655726	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
86803d19-f14d-49c3-b503-0ee7a815cf8e	88aaf4c6-9e72-4375-a597-ceaa7e655726	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
c40a120b-8f6d-43c1-883f-413c451772dd	71b4fa95-1f31-4945-8dca-46344ab5d599	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
d195a127-3f14-4bd6-987c-2ca8fa36bcb1	71b4fa95-1f31-4945-8dca-46344ab5d599	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
7f104c33-46cf-40b5-b2d2-81d89e3a21cc	71b4fa95-1f31-4945-8dca-46344ab5d599	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
66d348fe-aae3-469a-a188-372beaf09d8d	71b4fa95-1f31-4945-8dca-46344ab5d599	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
228455d6-1218-4107-a52a-96c188cf853d	b54d4b4f-37e0-42d5-a409-45df301eb14f	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
950cdca6-20d6-4b2a-8bfb-92aa5b1e9c1c	b54d4b4f-37e0-42d5-a409-45df301eb14f	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
7181ab26-3874-425e-8b38-0f3a9324186a	b54d4b4f-37e0-42d5-a409-45df301eb14f	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
2bd28e68-08dd-4068-b57d-3f6306fc63ed	b54d4b4f-37e0-42d5-a409-45df301eb14f	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
5797686c-d23b-4395-9bfd-ae0f09561329	47339f7a-abb9-4618-9f21-14ba380d5425	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
d7b1beab-14bb-4bb1-a292-306dea739b1b	47339f7a-abb9-4618-9f21-14ba380d5425	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
0003a2ae-2b70-4a0c-a897-31fbd0eb132f	47339f7a-abb9-4618-9f21-14ba380d5425	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
3c2ecbc4-b47d-4c47-83ec-fa494cd2fcdf	47339f7a-abb9-4618-9f21-14ba380d5425	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
65600c18-b4b7-404c-97a1-2f1ada982264	5b46e328-c306-4454-9fcb-87c021f4a18f	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
66741348-7249-495a-8f2e-0dbb205b98b7	5b46e328-c306-4454-9fcb-87c021f4a18f	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
be9f51ac-22c0-4206-862b-ead328a63895	5b46e328-c306-4454-9fcb-87c021f4a18f	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
29118012-b358-4f7d-92a5-33defda15264	5b46e328-c306-4454-9fcb-87c021f4a18f	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
bbe16628-7d71-446b-8df2-11984404ec2d	7b7775c6-784b-4a25-a982-4436e7198505	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
7b728fd0-9a93-4af8-86f6-7f580df3045e	7b7775c6-784b-4a25-a982-4436e7198505	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
ba64bb27-40a4-458a-9612-5a3248242c49	7b7775c6-784b-4a25-a982-4436e7198505	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
898eb822-f9db-46df-9899-72df6103a11c	7b7775c6-784b-4a25-a982-4436e7198505	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
d61518e2-06b8-4ae7-8d7f-f593cd208ea8	23a2cc24-d621-463b-83c7-4079e33b2d69	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
a222680f-18c8-454c-a266-ea0ffd396ffb	23a2cc24-d621-463b-83c7-4079e33b2d69	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
2c477884-7394-4880-8dc0-12fb898ac058	23a2cc24-d621-463b-83c7-4079e33b2d69	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
1d0589ae-7bae-485c-9f80-01c061078aac	23a2cc24-d621-463b-83c7-4079e33b2d69	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
fd580054-37c6-40de-86f1-9e8f17a96dcb	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
da7642da-ab6a-4f18-b29d-ef970862be69	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
c23e2f17-791c-49e0-bb6c-5e6543eaaa4a	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
a9c3fbfe-0aaa-4652-998f-5efde19cdf01	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
03ab256b-b94d-416c-835a-f0727ae3e77b	6ca0280c-04d3-4615-8dce-04a677a2da42	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
80c35d1f-05fb-4356-90cf-d50d890aa217	6ca0280c-04d3-4615-8dce-04a677a2da42	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
957dfb58-6b22-4179-a4c1-50b44c248559	6ca0280c-04d3-4615-8dce-04a677a2da42	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
0a8bf9dc-cc83-47a9-9e26-dcd18fd0461c	6ca0280c-04d3-4615-8dce-04a677a2da42	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
d3ebd6e2-fbd0-45e5-b664-4072fe757ff6	36bfec9f-ffbd-4853-b610-252421f84fdf	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
61326926-6ff5-4a96-9a75-c0240d4640cf	36bfec9f-ffbd-4853-b610-252421f84fdf	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
94a6961e-06f4-40ac-a25f-e544488a9f14	36bfec9f-ffbd-4853-b610-252421f84fdf	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
3398edbe-2d36-421c-b401-1359bc89a848	36bfec9f-ffbd-4853-b610-252421f84fdf	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
186d23f4-2445-436c-bb88-3a7b5870f5d3	297dfc10-2b90-46ba-a609-4f90eb6e2dee	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
6f771473-626d-4cb7-88b0-e4209e48daf6	297dfc10-2b90-46ba-a609-4f90eb6e2dee	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
001084c7-682c-4bf7-b1c6-5acdee2f1c4d	297dfc10-2b90-46ba-a609-4f90eb6e2dee	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
ed74c94f-15df-4f77-bf3b-95409aa910a1	297dfc10-2b90-46ba-a609-4f90eb6e2dee	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
66edd566-56d7-4131-95d3-292f58528889	fdb18651-6ff0-4c50-b238-6932cf0e206f	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
15353d5e-3780-4d00-9d24-839b5628193b	fdb18651-6ff0-4c50-b238-6932cf0e206f	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
9632ae61-380e-4738-b0ae-0cc7b2b17811	fdb18651-6ff0-4c50-b238-6932cf0e206f	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
d6cd9801-489a-43bf-9c13-29705825e2de	fdb18651-6ff0-4c50-b238-6932cf0e206f	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
683cc5d2-ab11-4b69-8af7-7443dc92425f	7dc05d74-75a0-43ee-8586-98654a60f51a	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
7018b164-3ba5-44fd-8bc5-9abea5f23f63	7dc05d74-75a0-43ee-8586-98654a60f51a	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
526f746b-5b84-4d56-ae07-344bac79fc83	7dc05d74-75a0-43ee-8586-98654a60f51a	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
4760c18f-d55c-4e69-a28d-3a911afe0c60	7dc05d74-75a0-43ee-8586-98654a60f51a	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
dba0610b-892e-4301-ab90-f45b97df187c	c62a867c-fa38-4694-a44e-3af9757b4ae9	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
d050b7c0-b339-4eee-a724-0525b28c3e78	c62a867c-fa38-4694-a44e-3af9757b4ae9	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
cba823b6-3995-479f-a61f-162ce8df2d6c	c62a867c-fa38-4694-a44e-3af9757b4ae9	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
acd3592b-7c56-46b8-9c07-30749d9b79bd	c62a867c-fa38-4694-a44e-3af9757b4ae9	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
9bc55f65-2310-49eb-8992-ed7f6112cc38	b966bff4-2b35-44dc-a8d9-2952942045b2	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
e7e3e7be-5418-48ea-9425-4eb340a1e86d	b966bff4-2b35-44dc-a8d9-2952942045b2	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
200eeca6-a14d-4c72-a3e6-6333351a5bd5	b966bff4-2b35-44dc-a8d9-2952942045b2	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
bae53867-91e9-4ff0-b391-ce4fc663f21c	b966bff4-2b35-44dc-a8d9-2952942045b2	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
fe96d783-26ac-41ef-85ee-3820672f462a	80863d7d-473f-486c-b513-6eeb60183540	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
66f81d10-58e9-46dc-9a1c-38fe391517c3	80863d7d-473f-486c-b513-6eeb60183540	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
874428d2-c72d-4746-8b98-7ab7f809a555	80863d7d-473f-486c-b513-6eeb60183540	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
f2d26c46-d3f4-4664-b338-8ffb740555e7	80863d7d-473f-486c-b513-6eeb60183540	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
7ad117e7-1857-4de9-b7b4-4b98d658e0fe	ede64228-ecaa-49c0-afe4-25aac20d18e7	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
5a71c44d-a195-46cc-98cb-3b5862a4c363	ede64228-ecaa-49c0-afe4-25aac20d18e7	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
ff54aa66-1ab7-4b76-a8c0-75b0ef11f1c9	ede64228-ecaa-49c0-afe4-25aac20d18e7	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
252bdd9c-b4c9-4e3c-9f16-fdfa7d0fc576	ede64228-ecaa-49c0-afe4-25aac20d18e7	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
c38783f8-b80c-4642-bdc8-cc127a3b6dff	0a247341-7752-4cc1-9d81-a27e482a6659	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
9f257998-944a-4bf3-93f7-9d71e8c19bc2	0a247341-7752-4cc1-9d81-a27e482a6659	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
116bd855-ed94-402b-a844-44f1ce6f851f	0a247341-7752-4cc1-9d81-a27e482a6659	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
ed354aaa-c5da-4179-a31a-aea5ca330203	0a247341-7752-4cc1-9d81-a27e482a6659	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
95b798f1-9128-48c4-bb79-c238cb46ae9b	bc141a47-14b0-4d1e-8418-4f486b0d8576	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
15c50e91-8fb8-44e3-87ed-70e2c91b9db2	bc141a47-14b0-4d1e-8418-4f486b0d8576	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
54e1154e-86f3-4d6d-9a86-2af74a0e8b9b	bc141a47-14b0-4d1e-8418-4f486b0d8576	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
0202e36a-6df1-4bbf-9b32-082d8a54e44f	bc141a47-14b0-4d1e-8418-4f486b0d8576	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
49fd4bd3-71f6-45c8-9a61-6a23d4d16126	ad0f5daf-710c-4589-b380-28a8e61beb02	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
abad4611-034f-4ed6-83dd-d659ea3265b0	ad0f5daf-710c-4589-b380-28a8e61beb02	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
cdfd40e5-da75-464d-9fc0-4d3b4f7f8b2f	ad0f5daf-710c-4589-b380-28a8e61beb02	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
4f465c8e-badf-4a74-9cce-59095325a911	ad0f5daf-710c-4589-b380-28a8e61beb02	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
3d9367b6-ec8c-4466-bfb8-125c971c41a4	d0110aa9-d621-4b91-8405-8a3cff85eac6	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
bdb9c6e0-c847-472b-9b1f-7d0512b7a862	d0110aa9-d621-4b91-8405-8a3cff85eac6	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
6d04a6f8-b3d3-47e1-b79c-50d0c37925d0	d0110aa9-d621-4b91-8405-8a3cff85eac6	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
acb3eab1-3fae-4a67-925d-ab4ac2fa13c7	d0110aa9-d621-4b91-8405-8a3cff85eac6	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
210d302e-1098-4c6f-b97d-752765fa79e9	6caebd8c-1d89-4656-957b-7f91e036b116	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
dcb38471-dc7f-465d-ba98-aeaaf73425d7	6caebd8c-1d89-4656-957b-7f91e036b116	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
ab180964-fac5-476a-9d84-d22a85df4b5f	6caebd8c-1d89-4656-957b-7f91e036b116	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
30333e14-b021-44e0-b7c9-fec09f7c996b	6caebd8c-1d89-4656-957b-7f91e036b116	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
1f7b2a8a-27d0-43d8-95d3-9253c1b48f08	40f9807b-4f8b-4d94-b8fb-4523259a5513	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
076726b9-8e3b-4b96-94db-24b96f9fe05a	40f9807b-4f8b-4d94-b8fb-4523259a5513	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
5fbd64ea-e1a9-48a3-bc36-f7e6e7995f66	40f9807b-4f8b-4d94-b8fb-4523259a5513	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
6b2bb460-eba5-4f37-8000-e10fc53566a3	40f9807b-4f8b-4d94-b8fb-4523259a5513	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
113a79b9-fd3f-4683-b951-94148a732a0c	f1ab5868-4dbc-43d2-903f-6a3d809becd5	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
51e80a20-0ed5-46e8-839c-f5f8318a6432	f1ab5868-4dbc-43d2-903f-6a3d809becd5	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
e24d24a7-7b1c-4db8-9ee0-6fca0defe5d0	f1ab5868-4dbc-43d2-903f-6a3d809becd5	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
5a54fd85-30af-4803-a6b1-a80c3c14b504	f1ab5868-4dbc-43d2-903f-6a3d809becd5	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
43edfa30-d420-4d58-a32e-d1285ce19947	01ff3998-0aec-4109-82c8-b1be3742d0d3	I	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
be2c19d6-2147-4918-8fa6-90943a9679e7	01ff3998-0aec-4109-82c8-b1be3742d0d3	I	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
dfa9b7d9-05b6-4a0f-a51c-6a2e433cc97b	01ff3998-0aec-4109-82c8-b1be3742d0d3	J	5	6	5ddd37ba-17a9-4e23-812a-8545989f913e
b3f95712-8fcc-4f9b-bf5f-52e6d85fca49	01ff3998-0aec-4109-82c8-b1be3742d0d3	J	7	8	5ddd37ba-17a9-4e23-812a-8545989f913e
\.


--
-- TOC entry 5300 (class 0 OID 24811)
-- Dependencies: 229
-- Data for Name: seat; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.seat (id, room_id, seat_type_id, row_label, seat_number) FROM stdin;
49e02b68-8ddb-428f-b598-2b77a7823096	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
9a9968d2-8974-4be4-a80a-57906c86741e	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
e619cd4a-8961-4dea-9d23-1fe810602800	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
7ea5faa2-a0a4-4166-8523-2130c07b2388	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
b1dc35b7-66d3-4d8f-b705-587b0e82148a	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
bd7269e5-ee62-4fc2-a928-6b8f1d5fdc80	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
6f3a0fe4-d707-4265-82f5-e94cbf233af2	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
baba5371-b1f4-48ae-89b3-87e173d91a3e	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
afccf3f3-7021-4ab7-968c-487406316fed	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
93998041-757f-4160-a801-329101faeaa0	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
9ca833db-c64d-4bf7-bcc0-9d593416f519	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
d1ef7e66-d66d-4cf8-8368-008a7c8751d6	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
128fb9d9-9cea-420f-a5b2-41d75ee609e0	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
ad4c0050-5488-4370-9a74-f70011535c3d	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
ec6894eb-c418-4a49-856a-32476f5c563b	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
04723663-27a3-4172-a12c-56e0f642ceae	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
3c7344c3-c768-4682-b66b-7c98ae11dccf	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
d6e8e260-7cd7-47f8-80ef-b2c3257fd01e	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
539f4880-aaab-45ab-8bf8-e19394f58419	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
ed875d65-de4e-4a0c-b5a8-390f588c3c5a	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
c51cb92f-b50e-4c73-b7de-f935d3c772b9	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
14744406-ccdc-45e6-bf9d-6357beadcd8f	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
7623a527-895c-4e82-82cc-f3d8d06a9d37	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
b54707a1-4598-4b79-a601-2b56a8b26a4d	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
0722da59-87a0-48c1-8ab9-ce5c1bf38ae5	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
c55115fe-6a2c-4d7f-b809-5e11e8ff6cab	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
0bda7ebb-db64-4bf9-abe9-e8436779c511	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
e78f33c3-5046-43b0-ae26-90255bb020f6	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
7b719bc3-d071-473b-9ad5-3be512952f27	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
0c58dcd1-f698-47db-bad0-594853d51fa9	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
da8232ed-00cd-4b3d-85d3-64809859da6e	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
05b01a3f-5eb2-428e-b5be-817c1d4e511c	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
07c435d4-d9aa-4755-ab78-f4e1e9577a49	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
822fc1b6-6f47-41b5-8ebe-e46f4a8f72a6	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
a5295dd6-4685-44b2-a34f-ce312fce060b	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
5eb7800e-d751-482d-906c-e931fa39be7e	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
8a2b4368-9bf7-493a-b844-ffbbd4d0a47c	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
80707d50-39ae-4e51-9e49-87962b6914ce	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
1721ea02-d504-4da9-86ea-e76ed7ca8532	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
dfdfbcbf-4ad0-428a-9f11-06aac4da6def	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
eb0f1be1-e20e-4480-ad66-372549ba7cc1	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
68756758-4dc0-4bed-a281-523da4904288	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
b906fa7b-195d-48f9-9c0e-459ec33d98df	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
9b2980f9-03bf-4afa-acb9-194c217dd5b2	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
cd85d607-acb5-4fdc-95c3-4b124651e85f	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
eb2d8907-b79d-4e4d-b558-4a7f9505591b	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
9b23db89-486d-4a5a-8b85-e037be7bcf18	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
22d8b8bd-587d-4c2f-ae50-327bbb4cc71f	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
178b11d7-1f46-41b4-a204-22b84c961270	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
b154baee-4753-4f5a-b001-546862d85119	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
233ad0d4-d9ea-406a-b4dd-7578cb907a74	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
3eb596e5-bbfb-4d9f-be56-46961224f1c0	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
ad4f2ee2-5f92-47fa-a01c-24c7424c3325	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
df4ea858-3b97-4ad0-a7f2-cd54bac7b748	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
209a071d-c580-4bf0-aacc-6755b6b1bedd	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
f0e4d44f-dad1-40fa-bf3e-2c10418b6316	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
8531f588-09af-476f-9ec7-60300da158f1	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
5159db8a-9b20-4590-9b45-5c9108576fa4	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
766c9914-c2e0-44d8-867f-ea20c18e3e1f	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
4e265645-388d-4bfc-a378-317fcb48f630	67746a7f-9a3e-4066-b7ac-965f8012ebe0	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
90893cc3-5dcb-4e04-915b-2121c9fd6006	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
fafca595-c9d9-49d1-9904-1fa29e9aee5a	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
6c24ef52-9f0c-4be8-9e3e-f4e15cb7580f	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
eb9116c5-6f59-429e-9b00-b0974d509ddf	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
27b85187-21a1-4838-bc1c-d30a55d92389	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
012c5de3-c497-4c42-bea3-665042f06c79	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
f2c1f774-e7d1-4dbc-819b-4d01e819390d	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
e6eabe6f-5418-4d21-bdc1-fa96bd18da63	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
cdffa2bc-abe8-4329-9d98-c2bc6d65f11e	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
c0ae3bbd-5530-4fb1-a470-8c5f0732c1d1	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
a1138a3b-945e-42b3-b525-2943964583e2	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
3e66b1c2-52a4-46db-a76c-8a5fbd12bebc	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
adbec030-4253-492b-9187-2df59d8bc776	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
754d0e28-8d15-48ba-a62f-efd0de509f4f	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
878c33b0-8085-4c4d-91b6-bc2315094921	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
ace79f27-17ee-412c-91bd-ea3c8465da14	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
bded9de9-68e8-4a63-b455-3cbcd8d99b1d	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
2e1713e6-0e68-4895-a3f5-73ed8204f2bb	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
c4e4a643-7690-4e58-b971-a89d577afb45	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
2fa181dc-2ba0-4821-82dd-57d76e3faa7e	67746a7f-9a3e-4066-b7ac-965f8012ebe0	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
547f64d9-e2c2-4532-a5be-59a83892f8f8	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
959bc38c-3677-4f2a-a104-8833ec930699	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
61fe40c2-a7b5-4d88-82e5-255710f33a02	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
71c8c92a-47a7-404a-ba34-6cffbb064edf	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
5e46c760-20a0-4c04-8ecf-7719ec197f47	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
23970175-bad8-405d-b727-2cf121d96dde	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
4c923fde-427c-4cb9-946b-6bc24d053898	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
22e22633-51d2-4a96-b2e6-f621e78a2356	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
e936d315-37bb-4391-a7b5-56ef9df07122	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
5afb8918-e9e3-4c36-9ec2-b7f8118cfa1d	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
f9754776-a3fb-4520-8fa7-d1e56e72c3e5	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
c4e5da8d-5bb5-43dc-b606-6da6535493f2	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
64c25b06-07ca-4870-b724-a3a241d3a161	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
74aa650c-f15b-46bc-8be3-184a24fb1a05	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
eadc1bb5-53aa-493b-a953-a228ab5fca42	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
8375a510-cabc-4a72-8819-3d737a649647	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
a8198876-513e-431e-8e47-af34587e7e92	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
14fad6bb-c768-444c-a549-006a15bf4543	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
21174f57-c2e7-4608-b4c0-010ce1724944	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
179e3549-acd0-41e4-bff5-0c3dbff869c4	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
4ad73862-af85-4e89-bf0c-8a1eb2f766a0	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
ebddb450-f76a-416b-8909-ad371ccea80c	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
9b60dddb-d836-41cb-ae55-1de37965aa3e	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
d9416f13-370c-4d9c-a2cd-969ac7607533	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
a9997c91-8dd2-4fa1-8423-c6bc7efc147d	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
185fce2a-d13b-4494-8699-480f3c74d319	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
5192e748-3b55-40e7-84ba-28093ee49b82	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
4d99efca-46ce-4dc3-bd7c-b7b8942cae46	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
54e29546-0dd6-4286-8dd1-4bb68153aef8	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
5b8bfa15-9839-4e99-8b85-bcd848f0ae1e	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
1174d578-e504-4792-91a9-c6403e63d036	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
1066bd99-3177-4876-976c-3817b8f3a137	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
3e06e758-c643-43a3-aebd-afa5908132fe	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
f4729c50-e8fc-4810-b14c-ccb45fac3e5b	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
f4072ddc-8d8b-473c-960b-8e538bac3964	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
eb2c10a9-dd3a-4e60-ab4f-e9ba5a1612b9	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
be18379f-6b7b-4610-bde5-bf14518ec347	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
08925eeb-5c96-4a58-a7e7-9c143f856479	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
ab9a8b4d-bea6-4618-9532-d8ad9c045108	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
a4565ab7-eada-4cbc-b429-0b20ef232203	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
4f2cd98a-223c-4e08-a30d-a65aa5bd5aae	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
6e760531-8449-443f-9b0b-ab8b6d5cfb43	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
b0ad9c3c-2884-4b35-8d52-efcad3c3319e	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
15f61d73-6e4a-4cd7-ba08-ec022006f2ea	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
899edef1-4703-445f-b04c-d603f806e9cc	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
e485a7b9-2cfb-4863-a5b1-7a6e500aa48f	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
fc7f43ef-1f5a-453b-884a-65bebcb1db3b	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
30ee208f-a9f8-4b99-9e89-b2e2634cd1e8	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
c97c045f-105e-4d1e-8a3e-dd54c849b904	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
01c7c0f0-667a-4096-b6eb-5eb6513e95ea	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
9f12df73-d72a-4357-ae21-91c368e85a9d	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
5604149a-7345-4246-9379-75db5a76b54b	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
c697ebc3-3589-4ac9-aac2-ed34387f771d	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
2d50e390-29cc-490a-a512-407841df8682	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
839369f8-aa26-418a-8f11-6c20017b740f	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
28da42d1-9c58-4084-9fe2-5225d289874e	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
98f6b781-7ce1-4160-b7d8-fc90acf70263	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
d316a6f4-78ae-4702-aa7e-f501ab268fe2	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
1374b354-44db-43f2-a7d6-8ba81df375be	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
632e8ba8-28a4-42a1-8d62-58ad6347944f	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
7f1938d3-56d5-48ac-ba87-30a6b29cf25a	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
31cfcf33-5fbd-40a8-957f-f430d6599e69	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
a0bce927-44d5-4db3-ae39-4351718f0664	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
0c764d34-60f5-48fe-b901-456157c3c582	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
32b11448-3e3b-4f74-bd19-6e585044c574	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
1b223c47-fa31-4d9f-8d0e-0f22a92d1576	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
b5003645-b7a9-4a98-b69a-87a8326c16df	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
2dc7166b-5c37-4431-b94a-6677a77b5900	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
a6a61e36-e864-431e-9c47-93643868e0a0	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
24a3c45f-42b8-4c1f-9d90-7da690e54348	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
55acbce1-64d1-4048-945d-1b1d7ec2da13	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
1a3bb37f-66b1-4017-babc-efb82611b1a8	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
feff1067-b10e-4a70-82ed-eeb17fe768ea	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
4e263153-40ac-40c0-a736-e9ab3cf55147	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
262e2635-b164-4034-8323-67a62906dac6	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
d49abf16-a6cf-4bae-9802-d484fa9e7b93	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
869c2e5c-2849-4a1b-b22d-531a492ad9dd	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
e49bf313-3430-4d6b-9f0b-710255060efd	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
2a0ed4cb-8916-4359-92d3-3ea36c3b9e0c	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
7b241f3e-d448-4d97-ab20-a879af8eb91c	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
6993183f-e3ce-4139-acbd-abc401c998e4	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
8540445a-aea1-4d89-99b8-5d5b1cd89df8	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
d9fcba54-097f-48ab-85b4-2384afdbed38	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
eac16a62-2a70-4686-8cc8-48a5037c730c	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
95618a2f-0179-49c5-a26d-e02d2bd51d44	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
fa0fc20a-12bd-44b3-99e4-d9da1634b035	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
2f459aee-3f14-40e5-94f1-d31c821e5fad	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
81cf9d83-6ecc-4da5-ac27-389b33dc1420	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
3a768824-f44b-45e2-b37b-8107f3c50d99	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
98e5602a-cc1e-4dbb-813a-d10baa2d73b1	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
8dbe3e2e-ffb7-4fa2-9183-09770cf4ba78	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
3678433e-4bdd-4839-ad06-0d92b98f9361	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
b29047e4-7ba8-4147-b76d-3f3086808a20	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
15c15f7e-979c-4414-befa-f3257b7a8c7e	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
e1168c26-534c-4d47-89eb-ee87761fdf26	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
57ab20a9-70ac-4576-a4ce-153d43024b2c	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
df50250f-5f1b-49d2-a38a-bbae4aa78607	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
c91bc179-2b5d-433d-90ae-f0520a20336e	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
9214bad2-55be-4f85-9174-874696f3094a	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
05ea4922-4ed6-4097-b979-93797fcb4e44	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
06976765-8366-479c-8c3d-05197ef7b975	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
2a426ec6-e9bc-4237-ae6e-169f941d2a2a	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
2dbc9ccc-6880-42a6-86bd-7b2fe3dbbf4e	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
ffbf94fa-8f7c-47cf-a2d6-09d2d5b9aa60	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
60d2aa31-aeea-45ab-952c-1d6418e5424c	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
21854ab4-938e-48c4-9932-c9cb87ac9529	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
abd72b96-cfa8-4331-9384-9a07e5cb8a82	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
9c9e44e7-cfbe-4230-8766-8c4eea17041e	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
0f2dff11-8b39-41ee-9f8e-f898650df22b	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
e62bef6a-d217-44ef-a7ab-83e1a7d6c716	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
de0440db-fd17-42c9-be62-282e15887651	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
fba8da8c-1834-4753-8168-1d3d7cf11897	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
9b2c8f15-2221-49a1-9965-b05731ad5ffa	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
9dde9238-4b8e-4dd6-a4a1-b31dfc09d41e	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
bb2a13d2-6d7a-4ac8-b6eb-ced78616a2fc	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
7d8b3f16-ffb6-4a25-b217-bbcd34efd795	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
292cfdc7-cabd-41f8-8202-59f0341afaf3	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
ffe285f6-36b2-40d7-a219-26c0e59d2f9e	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
ce2963dc-69c3-44c5-bd29-9b11833ef7af	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
afdf20d4-fb08-49bb-9c52-83ecd35425e5	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
9c8eb023-90ab-43d9-95aa-927bbd60fb62	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
b035b1bd-1164-4af5-a81a-55ff9d415879	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
abc4f344-3a0d-46f7-8185-fb528ec6aba6	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
8d1351c7-54db-4614-99f0-02e623e16dc4	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
ded5a3a8-30d7-4cbf-aaee-c83995261e38	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
40b8b9c1-700c-41e5-bf25-70ebc701f011	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
947fdf90-89b5-43c4-86ee-4ffa671dde01	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
ccd7bf94-f7f4-4db1-a343-622548edfbb6	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
6fdbc397-a670-4a37-97be-c9c7255ab228	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
a217d2b0-6582-4cda-98f5-6e40bc4a8909	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
ff9480cd-4948-4eee-91aa-49fc40b5ca55	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
76d4926b-6c66-41a7-a11f-e50141831c97	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
26d25336-54e6-4c5e-9234-23e031f526a4	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
6240f4dd-659d-410f-992a-9254f957193d	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
5a6c70c5-01fd-4ce1-b1d2-5d4ac303984e	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
b43dedad-9149-4936-bca6-960cf17228a7	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
19815f1c-a7f8-4504-814e-19e8808326c0	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
e054d4eb-6b20-47ae-b0b2-2486819bf7bf	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
1a762506-1ada-4a34-b436-c4a201732616	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
42543cfc-0d98-4804-863c-cf885c289c0b	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
0d78d0b5-c46b-4e78-8cc0-1d40aef4060c	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
e3ae7bfc-718d-4e31-a70e-d261b565867a	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
5adae667-d4ac-485d-aadc-801f8da802da	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
ebaaa3c2-6b54-4ecd-ace1-efafcc3a8488	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
ca5dc9e5-ec96-4e29-8b87-19968dda93da	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
a723611c-8ca5-4b1e-937e-a8b480a14a4b	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
b9fc52dd-cb38-44c3-9640-b1ba9f6d1946	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
03a4cf00-45d1-4704-a410-1233ecfae168	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
ee38dfa8-942c-4a98-b4ad-ad971be709db	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
4de2e8c0-cacc-405f-acf9-4f0162357802	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
0da5adcc-8911-48c4-abb7-3987b0b7b05b	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
5c22422f-3106-4365-b2d2-fea489aa63d4	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
abbca2d0-5b88-40f7-bc93-2644f845f614	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
1e9c7a87-5b66-41a9-a5bd-db6ab865d70e	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
eff01b7a-45e8-40e2-8baf-bfa53d1dfe23	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
c4cd1a27-f19d-4154-bd03-9b91c0bfdc13	7f5da690-5f42-4dff-8b91-2a62900b4402	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
4efdb021-43c2-4daf-848d-64d9fd03c8e0	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
7a77ca4f-2ec4-405b-9202-b04ff6de3429	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
a6fef63e-0dbc-4649-8067-245caffbed1c	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
1244f32c-4121-480c-9b9f-ecfdc735f48f	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
bd886ed6-d846-4574-a4f2-b9d238db7147	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
1613989d-6c54-46b1-a40f-a9329b8253a5	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
2626107d-a4d4-42c0-8104-4cd104ca8620	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
a9d34b38-b4fe-445c-b3f3-70858c74fb90	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
205c44c2-d542-40a6-a468-c36384aa6ddb	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
d17713ff-01e9-4933-a3b7-d67b101fce94	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
d5c46aba-7e62-4f8c-ad36-dc026e6bb515	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
bc8ecdd8-9be0-481d-b34d-c84c3d37d7db	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
1a22840a-96f0-4af5-a99e-e6b9b1e2a50a	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
b754c180-c0f6-41bd-b0d4-1eeacabd19d8	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
6f0d5208-b7bf-4615-83b7-5f347d75befe	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
7e444fb2-913c-4b20-aa01-7fe60ce57270	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
e63efbc4-2746-420d-8897-dd2ef96529d9	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
fa334ed8-da8c-45f3-b18b-a8a857db4eef	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
1795dc6c-cf8b-468b-a5ac-1cad68c4cede	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
53915284-457b-4144-9143-b2e0cb7623ce	7f5da690-5f42-4dff-8b91-2a62900b4402	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
8389239b-4f78-495e-9fc6-ebe1d464d30f	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
de81f387-8746-47ca-8682-28549b0b5dc1	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
27cf51fe-6d15-4eab-9f55-3459eb0d4788	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
8cc6d2ff-d738-451d-b6b5-2d1fdbda39d9	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
c3ae9b79-c417-4888-9f19-18a901a7aed1	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
60dcb9af-fcab-4038-a052-79ef66511aa4	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
051e1555-02ba-48cb-93f4-f34a38417072	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
bee4237f-2770-4542-b4cf-645092c0059c	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
cb23113f-0123-422d-8a12-4116d218070a	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
c65695f6-093c-4eaf-8c6d-b20669e8c926	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
5f1dfcc6-78dd-46e8-ac44-e73e49cef020	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
f9e5bf7b-d3f3-4d7f-b32c-9d89b4db0065	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
fbd1d59e-df2c-487d-bd81-4cc84f897c2f	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
3053ef2f-beac-4554-8296-bc42ffe6f8cb	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
efe58245-a243-44fd-b2f3-e95e8a484a32	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
feb70afa-f2f9-421e-a846-d280268837a7	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
e8d0c0aa-e95d-4a63-b65c-b9cf6290794c	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
3bdec189-090f-4267-b78e-e827fb131add	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
e75665b3-7f2f-4978-b429-8a925b6b6669	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
dd7ef664-ee7d-4ec1-a8c1-8c75b5715ec1	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
7d9b262c-c748-461d-a1ae-efb6abbd3708	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
4312f6b5-5bd8-4643-9c46-e9ef2bb535c8	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
db9381f0-8046-403b-a7b0-39cb2d09fcff	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
58f7f6e5-9aa3-4489-af80-aa0568dd3b57	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
e6858c21-6428-4da2-bffe-e019557c8b06	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
1cc9f0cd-8f1f-4919-9a19-7f257b2b570e	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
17b9b851-fc3c-45e0-a1c4-b407337537c3	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
acf20945-2076-4882-a3f4-d7565ed26d88	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
fa1c6af5-a063-4ed0-8141-de743203ef2a	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
03129ee0-ace3-49b1-9a59-9d332c778120	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
c390ca62-132e-4806-b2cc-34e74b0798fa	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
078c1c05-36a9-48cf-96cd-7bab7e0d6e03	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
a48858dc-0c85-49b1-a491-34ef2a4d3986	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
0918dcd6-f603-43c4-a2b1-638645428df9	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
94bdbb43-711d-42d2-b7a2-7face40ce06b	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
80c9238b-0ae7-4f53-a706-d7356ba14315	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
d20cd026-4aa5-4801-a613-dd3703367f05	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
1f5ce909-4392-42b4-af86-3d1ef2e02063	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
2d270460-89da-43f7-b6f2-47047edd63b4	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
edf098f8-fc2b-4292-b11d-024047386a1f	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
4f1b6e57-362b-4582-8b37-e2716b15c9df	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
790f8993-7733-4a80-82d6-ee0f1c12346f	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
88b4a238-d167-4c04-b865-48d331065342	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
beb232f0-0afe-4b73-aa29-658612d41998	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
7a9b4c74-d37e-4348-ab16-5d5a68b51e37	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
50d49efa-6208-4b39-be50-671f0e56e388	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
d273c08b-6c9e-4d09-b62c-b2085c5e905b	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
2142fad6-6a7a-4ff2-934f-8092985c7e5f	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
a507b17b-4f7e-4757-8900-6363bbb291ee	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
7e6018ba-495e-4296-9c75-b7bfadc54059	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
be07ea34-7e90-4d48-b1b0-b3c73171dc0f	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
fe3ac22b-8fe9-45fb-8db5-d15cc45e452e	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
59899bc1-db66-4af0-b414-b237e7679d2a	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
6ef5841d-2519-41ce-9549-00f83d943462	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
6fa7fa49-5aee-4af7-8487-9fb790b6e290	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
6d2b4564-74d7-4907-a9ae-2c414071fdc5	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
1080b29a-b073-43c7-bb0f-d408e9da0f69	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
c90001fb-d841-47fc-9175-62bdcf313625	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
0a8817e4-0560-4307-8625-0815f688a427	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
e5f2ab86-00d2-4430-ab4d-71aaa5f206b2	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
7e13cf7b-b3de-4e5a-87b6-4a4234c54448	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
5e674ddd-ae4e-452d-8d53-aa4d4dffdebc	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
30e66d50-f8a7-4bcb-b6df-c50ebd0a47e2	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
692245b0-576c-486c-ae77-0d0feec4e32b	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
a6e18c79-9bb1-4b10-b922-40cb903f7360	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
f5c08219-91b1-4034-a4c3-36595eae1a93	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
51f71677-f4a4-4a59-86db-89fa57627173	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
aa27d104-ec32-437b-b312-433ade32d702	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
878c4ce2-9ec0-419a-afca-91ed034e1aff	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
9a8a8a47-6ed4-4294-90e6-059436f880ec	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
a7159567-5e38-42f3-8abc-f27da8fb3991	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
a2ee8083-b455-419e-9b52-01ae20e29a77	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
8553cdd2-656a-4f15-9bd7-fbb17f5d9906	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
9e70b01a-5ad9-4c3b-9a81-d3d27ac7418c	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
e8ac4009-7555-4278-9aec-18946ea81741	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
4c41f437-f3a9-4971-9715-ed89fde8a591	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
dbfeb525-aef3-42d3-a215-70e51c8cc670	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
0dbe4961-a58b-4f41-a96a-dda9c395de46	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
e136a38e-5f18-4a7a-a99d-794a360999b2	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
0360de31-58f5-49cb-931b-50c1b1d8e351	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
52f7ca07-17f4-45ac-a909-4dabfb832734	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
e69543e1-386f-484a-b1a7-015dd686cbb4	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
c81262f2-afaa-48ee-b15b-2bc5d7329408	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
d5b03035-045a-4355-956e-c60b037e2eba	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
108bd78d-9205-42d5-bed3-714b56a67a59	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
d86bf157-b1ab-4bc5-8258-eb934093e60d	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
f11c311e-928c-4678-9afa-c7fa9e51eb43	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
59668986-5c17-494f-9c0c-b6905d09a4bb	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
38245ad4-f4ff-4cff-a4df-c2d6eb381c94	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
29f31e04-69aa-4580-806b-cd563994d323	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
772d62a6-3f50-4538-b64c-365565b96492	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
d743894e-5baf-4179-9b99-af167de8e03d	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
d001ec8d-37ff-4d4f-be2b-57fa07b8378d	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
cc8643aa-ee49-41a8-b83c-a43f962bf53a	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
b4b40734-0361-4d93-a1e1-d38003c250d2	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
48bfab41-c9c8-42de-b983-02cc2e310c70	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
ae95c3d7-c32c-4a1f-bf41-125eec1ec2c2	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
66f2af33-3776-4145-8020-d0437f1f4f76	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
b1aa197f-4ecf-4056-b352-3b4b501c03e6	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
b0890894-7d28-4a65-a957-ee3de08210ec	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
c672877e-a0ff-4a65-bd9d-10ed32ddb5b1	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
acbeda58-0b42-405a-82f1-ccaa5468447e	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
c8b0e0fc-578e-4ed5-9a7b-83bfa0ca4e81	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
3a447517-a63d-45e1-b42c-813ade1dbfd6	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
a461077f-e821-470a-ab47-401af8f0c2fa	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
0975808f-ef5a-47fe-92aa-f9ab21b3d4b0	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
b9cc2141-1fa1-453c-a6d7-62749383f019	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
c4967147-0f33-456c-b88d-d27c30fbe466	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
bd57cc0c-9cfa-4b7f-8005-29957e69853f	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
6fa2ca89-ebd2-4b4d-87a2-33d7de51d5b4	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
5cf60495-56bb-46c0-bb4b-93a6c58d848e	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
1fed0940-6021-4d79-9442-8453b6604fcf	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
6075cb3a-9977-47fc-a81c-dcf1a66d46fb	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
c9eb477b-005c-4f7c-89b5-c39416298928	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
082bca7c-0f31-4dbe-abdc-a9a248706e2c	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
e652e268-49f3-44f7-81e9-7fac7c17a44c	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
310bfdb9-0104-43bf-81a8-b09419d3d18a	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
33e929f1-c064-4a5f-90ee-8af61901a3ea	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
249ac43c-eb91-4a2a-a6bb-cfe34ff5e90c	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
8bf5b074-a941-43fd-8b96-59170cf850ab	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
74284e53-0b40-484d-867b-769cba7b156f	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
74499fb9-750d-4d88-9334-6535ad200dc5	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
57a78a46-2db5-4938-8d40-db1c8f5066df	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
75ebf522-2434-45d7-947e-a0b32e0b09d4	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
7d7aa600-fbcd-4be0-9e49-4532e3d64dd4	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
b615080f-ac65-4eb2-b9af-0ad7c3a01304	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
cd750cf3-fec3-4866-aa95-c1fb7c8898f5	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
6ee4e57e-2c41-4144-bbc8-4e816b5b1a45	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
43737f89-164a-4982-b955-ea46c77ad520	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
847a1b40-47e0-4f56-a8b2-120677d45de5	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
f205a651-489a-4e52-b2b8-c1c0cc0d3b40	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
031251c1-a8ab-4dff-ae0a-aa138682fbaf	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
b61b5a4c-625b-47d3-8ec4-ab0545087f03	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
43416fa9-f574-462a-a60a-435d268ca061	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
bb8cc964-0421-4dc8-b764-c58b4c21f26b	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
dab67fe8-bc6a-4f44-92b5-e8a0d17f285a	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
366135ce-86ae-4686-a55d-60476a7ee9d1	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
ed4448ef-e025-487f-9550-f4d2d4fba3fc	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
0c623312-3552-4737-b1f9-5040dbc263cf	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
3e95953c-cd17-4061-8594-c17c8c833ebf	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
341e7300-3fac-49f3-b792-2beb5bc9edfb	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
9198e5f4-527f-4552-911f-c56aa00f0f19	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
a599c55d-f06b-40e1-b520-6a6abebe5e5d	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
2e085f55-78d7-4eed-8d23-187f039226ba	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
fdd740b6-1f63-4b8f-bc9b-c5c9639b0303	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
ab787241-ad1a-4a52-99b6-97046ee6e63e	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
2eef4774-f5dd-43c4-9a5e-12ac95c26b3e	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
4c44c419-fe8a-4f27-a4e1-c5ea25d6c972	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
a7b5edec-4a17-4782-a74f-09dac81e8f67	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
ddf2c952-6b0f-42d4-88fb-ef2f0445e412	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
4e9230bc-a22f-4a11-b699-56e8edeba01a	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
8b1eac31-ae8c-497d-b03f-805a40614ab8	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
481da22a-8622-46f3-85fa-850df6bb2353	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
3674473f-929a-4f8b-a859-ebb74f37f421	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
d2151c87-ae55-48c1-9b51-094750835b20	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
081a96a6-95bd-412f-bbd8-d23641da897b	aef42a98-9872-4085-9f7f-211d132b11ec	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
1cbe3f74-ad5f-4a25-aa98-adf0f2bcbc84	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
f6f33a99-a878-4d39-acdf-1d95f443b29f	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
372461cf-8ba5-4f93-9b4a-6a1344dee5bb	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
c384258c-e25d-446a-ad88-e1fc0487dc63	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
cf646989-c8be-4c21-8b22-c3f17607b015	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
7017fc3c-8e6d-4b45-bf4f-d32e47aef944	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
67c59644-7baa-42f4-8d56-86b6e5200330	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
60803b62-fa5b-4fd2-8f56-cc97cac43ff6	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
789cf3a2-6c02-499f-93f4-28c95229f6c2	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
e739eb5d-fa3b-4836-a996-3fee3f34f912	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
eec9ec49-ad14-4945-ae98-3b7de9569655	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
86d0134b-a655-4285-904f-1aa91b1f0940	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
0a68fdcb-2433-46ef-b0ec-c13a1224c357	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
ec24e948-f1c5-4ee1-a024-c690906ee865	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
d2eb7704-10c5-4156-9e2c-3cf0a35a7fbe	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
1d9854b3-31a8-4dfe-8303-9b6bb2e563ee	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
f501202c-511d-4fc7-bc3f-c606b7696027	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
06e57744-e846-44b0-be6e-c9a17942e174	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
e2d94abe-d4de-436a-b608-b39b5e7799a4	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
1104e013-49d8-4807-a331-3f8d2a2dc347	aef42a98-9872-4085-9f7f-211d132b11ec	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
fd3b90f2-bf52-4724-b17f-cee48311ca0d	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
5cc29184-37f3-496b-bd1f-aed470f2bd26	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
79f3d000-116a-4a6e-abc5-1666d05489e8	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
c4e04e94-5bb8-43c0-99fc-21816999c06f	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
51b04530-a86b-436e-8f8b-853a913b445a	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
0a1632eb-119e-4915-a7fe-31330779e012	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
c0ceddf2-0c63-4769-b7aa-4a4c903a484b	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
a367ec38-e6a3-471a-a2b2-dce5652e20c2	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
e739724e-087c-46ff-9b93-7e18568bf425	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
9ac79e43-0321-429f-a16c-efb7f08d69a9	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
b5f6142c-52d2-4c86-8266-c27794d12f7f	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
1a835618-5830-4f05-b2de-c33f967e671a	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
20bb0965-e9e9-47c6-9790-29fb9e4f7512	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
289cdff2-023b-4dd6-9106-8648b3a1e459	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
bf2efcbc-3ac5-4a48-9595-18d74b8d7016	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
06f4c443-d002-4950-b7d0-0731abb92f81	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
5aecbb1f-dd69-4016-9528-c33b09676c71	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
a4994dbe-1dbd-4407-b131-99a594548f1f	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
9a57bfdd-c201-43ee-9725-c000456395ff	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
20f1f701-d411-436b-869f-973740645912	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
d83853c3-1c48-499c-849a-18c10a1a2b6a	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
0ac186e2-dc02-409b-9f76-58f35aee11b4	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
0841efa5-1628-4e01-85a2-f087f67c5a19	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
d0ee1e0b-14b8-4544-ba80-7b38e174790c	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
00ef5b9e-3662-4bbc-a001-028a93344a81	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
246e3c17-0439-4609-8917-659ee4f6db5f	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
f213419a-b269-4fdc-a70b-cee83785513f	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
00ae8c21-f401-4e43-9b16-bff36fb00b61	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
eb116d22-05d7-49db-9ddd-1f2ba259986b	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
bd42875e-c4ed-439a-b61a-c18262307f81	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
7df5f0ca-de98-4729-abc2-fd5845fe22a3	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
2714bfe1-f81d-4613-a0e8-4b1306fc0469	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
c65f72eb-2772-4e5f-9343-64a18a72049c	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
9492ea0c-2693-4fdf-81fd-55578689f1c0	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
382d4f59-3a5a-4bbc-a6d2-26e516e8ccf9	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
87cdc95c-7632-44ba-9304-3e7d35021881	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
b560302b-c5af-4ae8-9712-33f977d433f2	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
d3807b3d-17bd-4feb-8f94-0d054c618df3	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
550ff029-f691-4487-b17f-3c4dd9106679	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
ca370565-545d-4bb2-8d2d-73e4cabffd4a	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
3d741a75-03be-4344-8b12-3d9b15272f88	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
d10edf25-7aa7-4869-9281-0c1fd7834406	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
95f689c9-afd6-4347-9eec-8b9ac3fd1b85	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
3a56d6e1-b446-4e35-a9e9-7b041dd5e28c	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
274f203c-a016-42e9-a773-09e5b63cac0f	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
0f3df67b-d0c5-4fa3-8d24-5003612ebc4c	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
e23bb34b-b93c-4e14-88d4-1d34d67664aa	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
babc73d6-e24a-4cfa-8f6c-24cfbb9a57ed	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
eaf267c0-abe9-4f3a-acec-82ed5bd63542	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
c0021580-6b00-4c08-ae6d-b1142a96bda4	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
6d521428-f07b-453b-b1ea-e25747869f06	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
e5ecc9ce-7d13-4b5e-98be-74e170208ca1	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
8628a8e8-8500-4a34-b27d-c7b0f46fec67	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
91aff0dd-97a2-4849-ae11-ee965171d3c1	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
970f97bd-f749-4dd3-9525-2d6ad64c26de	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
5adc7a9e-5b1f-4b7e-8e16-371754b76c66	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
4ea5cffb-2acd-4101-84b3-f9c3ac6c70df	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
6e5c2461-ee8f-4687-b0b1-5e5e3aba075b	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
3af40577-8f09-4307-9aa6-5115b8cd481d	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
c0bc6ff5-f483-4533-a86f-c0e89bc81610	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
9b9d80ba-2f85-462b-99fd-790110fb1624	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
7db6c45a-c4e0-474e-b8f8-2a71758eb295	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
3c6be59a-70bb-4fdf-ae83-23d697fd904d	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
4325ed3f-5ece-4afd-862a-267388de17ed	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
82bf3a95-a9f4-4119-ac82-4f5d0a96a741	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
eacbffdc-21a7-499d-97a1-d8de0df2c7e0	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
761c48f2-2177-4538-8ce0-37ac061f36d0	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
23dc00ef-ba9c-4769-82ac-0e7ccd654618	88aaf4c6-9e72-4375-a597-ceaa7e655726	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
f8ff55c6-118e-49cb-990e-667cb36060c1	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
239e81f5-d4fe-48be-929a-a2ffd51e26e9	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
f6180af0-552b-45b6-9ab1-750240093752	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
4776c9c1-e58b-4a49-8a84-650b8c9d00a7	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
62ea598f-f855-4e1a-ae7b-7b4e88402be0	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
30cac297-16ce-40c2-8358-174f3c6f300a	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
2d71aa94-fbef-41cb-8c58-39608a7c7093	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
31df7ca5-4d49-4acf-9714-0714e73b8a0d	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
f6342f7f-f34d-490f-87a2-6378c23dafe4	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
6767e6bc-7621-491b-bad4-d566f6fc1a5c	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
323ad68e-38e7-45d6-856b-61b0a267ba62	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
0cecb8f4-4a1f-48dc-8506-929adcecccd9	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
fa153ccb-57c4-427f-af19-ee0208f3641e	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
2f90549a-1bde-4bcc-ba37-64de7c2d92e4	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
d0393204-2b82-47ed-9c71-c3b01d458ef0	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
92cf7178-6fe6-440a-aefa-2a145cffea7b	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
190f7578-adcb-444d-a510-6360e6c3b84e	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
c997a60e-fe20-44a6-a55a-c982887e9cef	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
be1cd2f1-faf9-4857-b717-377b5c27e4d6	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
848f13e5-afa4-4e7b-ae5e-acdf0a3cd7d3	88aaf4c6-9e72-4375-a597-ceaa7e655726	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
351787cc-d63c-4605-a9ec-c9d6db121cd5	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
875e24f4-46e0-42c2-b517-ef71a8d1529d	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
428f06b8-d76e-4dc0-b9e9-7227938a3b78	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
7a4acc63-d860-4e20-bff3-96d9997a37cf	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
ec8f4255-2ccf-4c7b-b7aa-257cab972d59	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
571f3314-2ca9-4367-9199-e3db4a2c96e2	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
b3b9a307-6657-452a-9ef7-28680855bc9b	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
f3c3d331-bc07-4aa0-b757-ca3f762c3862	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
4369cdc1-a6f8-4607-9959-d9ede05c57e6	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
c1d97f5b-7c1c-4db3-8cb8-6105d299fefa	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
0114673b-feed-48f6-833e-e5d7ac799967	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
a6293e69-fdde-4280-8957-d8d6b73568e3	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
3ec4b550-de1f-448c-833d-ea00a20be63e	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
a6a5c476-e9ca-4789-8bf1-29f8b4ea6ea7	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
569d02d8-9e53-43f5-a5f9-94e49ba4d66a	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
a3fead14-971c-44b0-bb0c-d106c9ed7fe4	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
ebfce36f-8e14-455e-b841-125eb2039976	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
6d311c24-4ae5-484f-87cf-e6c52dcdd88b	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
e79c4ff7-5560-4b52-b325-8d58faf5622f	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
8822ce20-4ca1-4832-b72d-6897cc4a98b6	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
11af09aa-45d5-4e32-b2e1-b150b37d61ba	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
b2683d0f-807d-4eb7-8d96-1b368857c23f	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
a5121fdb-f314-48d2-8ce0-0cd7570e606d	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
d42b996f-da8e-47e9-9578-07250fcc2d38	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
accba26f-9866-4df4-8b80-ddf2d3877f4c	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
5329a71a-3c77-402f-82d1-bdbdbed1f967	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
f20bcf1f-eb10-42ce-93ce-7f1afd632454	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
277e3bdf-29e6-4ab6-aa82-17759d44389f	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
7c9e49c2-1d4d-409a-923a-7a1d82cdac78	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
6969803f-c655-465d-88d7-640590e97800	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
f81e355b-f281-4de1-bcd5-c119195626b7	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
7bbc944c-0bd8-4dba-aedb-4caff8f25cbd	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
8b86bbd0-0f15-4f65-9810-5714545bbf85	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
5575e3f4-6112-451f-9984-8fe64cfecafd	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
d9cf5dcc-c299-4653-9062-1c0ab524801c	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
70ca107f-4013-4cc4-93a8-cb69f7528776	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
bec81a89-fd30-480c-b270-9a2922696cfa	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
cba85738-47ab-46d6-aa04-40f766ff4516	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
15c7d593-37a6-4c2b-a329-f969095dfc38	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
6514953f-57ef-48b5-9080-f9633db9cb3b	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
41c64802-43a0-4b4d-a0a5-1906781871c2	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
ea8210dd-9db9-4cfb-acfc-2e857c0e11e5	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
92e3a4e2-b99d-4902-b149-96f123f708dd	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
9d6f5b96-b4bf-46de-b911-ead388ac01cd	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
880c197f-6e3c-41ad-b489-30597752afd3	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
01d59ff0-b94a-48b8-be3d-6b76a21cf832	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
52db7e79-4ec6-48bf-8936-2145f6685cdb	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
72013646-3e70-4836-b65d-b78b38ab78be	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
9ed14e82-ff49-40f7-956c-08861c73b908	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
6e9e72d0-2231-4a28-b2d2-688806afef36	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
a23417ea-7e3c-490b-bdf0-c512e6653a3d	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
85eea927-7f76-4307-925c-42149eee4a4a	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
030c768d-b514-448f-9fea-1c5d13949b8b	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
c905789f-32e6-4b1f-ad39-6109bd697e01	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
c1cda1b9-4f91-4a78-8719-28f7c8f197fe	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
90594072-baea-4a85-a875-a25607e2068c	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
7a013f06-55a2-4f8f-b3e6-50591e9fe627	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
1f0c0f22-da6e-444f-b860-1814841428a8	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
d73023b0-b631-4f8a-b54c-63bdbcaef57a	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
8cf57736-7c14-4419-919c-a2c041e393eb	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
6247a44d-59f0-4b67-a79c-4f9736cd153e	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
545635f4-52b9-4b74-b024-2a4d12db9642	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
54b5c44b-23c2-45c1-9e44-ab9098fbdc16	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
70aeec1e-d89a-4bba-b5d8-24539e56227d	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
5ee91372-c99e-420b-a0ca-86a2ebc05ce0	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
156817d5-7c70-40b2-ab0d-4e1940a49e79	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
06cd7a3f-f647-4b8b-96f6-00d2b5029454	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
cb9e2275-ddf5-4cfa-9ee0-54ebda1b5dad	71b4fa95-1f31-4945-8dca-46344ab5d599	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
4298b86c-80b1-4bb6-a4b4-72213ea5255e	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
0f8c45be-5016-4f90-8443-2243b7febcba	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
7b7bc555-f8a2-4a01-8333-152181a10ba3	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
bd271775-c957-4d4e-ab2a-0f813b20d2af	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
1f807c73-a748-46a1-b87e-c34e4ea91683	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
d5c4b899-2533-455b-aee9-1d7083c53e86	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
036732f9-b7ef-4812-89ff-4d37d2a4436b	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
a927053c-506f-4c57-a088-f689081685d0	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
ca1154e1-3dc8-49ec-9cd9-dfb797266dd4	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
c5d0e883-ca16-4325-9002-78690b143605	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
761e584e-4fb0-4fbc-bc26-bff3a279a683	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
5d6078e4-b4cd-4f52-ab42-29d8eadb0f3d	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
77b1ed0e-bb72-4eb2-8ad1-25a78b1ff10d	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
0265406a-c0f2-4b1f-adf7-71e54b79e7f5	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
49468dbe-3f05-4923-98cf-5de8b185b006	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
65cfd11f-b522-4ab6-8304-e9648ac7065c	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
83e60f2c-d53d-4fae-b552-0e70bbf7e013	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
d7822ad5-0648-47b7-adaf-c1afa23000fa	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
c6aa45a9-deb8-4657-8350-13c82b676189	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
13ff7548-f55f-48de-b269-9d98e6624755	71b4fa95-1f31-4945-8dca-46344ab5d599	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
1793c46a-b6b9-46c5-9a20-aba285af9b97	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
7e134c5f-cdbf-4883-b343-dd1a5f69e9d3	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
3ce6ffb9-8ad0-45bf-bb82-04c15ffb57c5	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
0e3a0eba-9c26-4774-bf1d-5af50ebe948f	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
ef2170d9-43db-46f2-a653-2ca5af948ef7	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
ad1a5973-32fd-46ba-ba90-8aaaf641edee	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
95c7f6d2-6fd0-433c-b0d9-4d11a81d4d1f	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
78b069fb-b5e9-4002-8b64-c4a21d7e2ab0	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
253e979e-826b-4adf-be5b-da1e11151d23	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
7f24c0b5-b616-4202-8e63-16b202b8935b	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
cc45e7a9-82b8-4218-bc85-51a3b41e853a	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
c542754d-2b97-4f1a-88cf-fe6b6c507ffc	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
19d2e24d-c159-48a8-a60f-449ace42d786	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
aa1cf084-3b42-48d5-ba94-b03f0cdf426a	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
f43c1b18-5fa0-4c80-88ea-d2927b66cc2f	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
f6acaed1-86eb-463a-81db-e0052922cbec	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
a33a3d68-ff88-4bc7-bdea-93808fac2ca2	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
4a4aa9c0-bedd-4474-a55b-06978b3de93d	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
1961c6c8-2f73-499d-b096-0fe53fcb47de	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
715e08e7-6115-413c-b374-0d27a7e3e598	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
8f784da0-c201-41c9-9040-8d54ffc39d53	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
2c11000c-b766-429c-a3a1-8b02c1076d58	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
72f4cf45-5e7a-4cad-887c-faf85878a851	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
ecd2fb18-ddcd-4a20-9503-52aef38b7d29	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
aa3a0cd1-6fd7-4dc1-95c4-ceb152630bfe	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
53666be8-4a68-4771-b4e8-909453c18f9d	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
52b0bf29-c1a2-4a19-95fd-625b2db5e8cb	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
f1d4208a-fe1a-4c49-8dfc-de9fb99dbac7	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
23a76354-9085-4a71-b5fd-db393fd75557	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
99c48fbb-465c-4b1a-810a-6c759e496eae	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
9adde2af-4110-4fe2-93bd-49a20d24d4c4	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
db30deb4-572f-4143-a3ca-510409e940ea	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
77d81169-a2b2-4655-96e9-83393aa53b34	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
7eb45031-51da-4197-9d78-c1cd81cc9c2d	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
85a5b0f1-c18b-4372-88dc-abf0f2caed8e	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
c06ab398-2f68-4e8f-a67a-004bbc2dd3da	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
6b98b5af-2701-44b9-9086-56f5b1fc597f	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
8b639dc3-40ff-4756-ad34-c776e5f75a79	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
a65d5f4e-f34a-4c7a-87ff-e37ae55aca57	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
f6e52b0e-b38e-4410-9ba2-2b13a9ed23ab	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
2da73b0a-200b-4df1-955d-78ba29509e13	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
7d74355e-1877-474e-9ebd-5c25f893abaa	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
2681ad08-5fa8-4fc6-889c-d85527386d2e	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
bb15c877-08f1-4960-b6c7-ad5e8d0ebf26	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
977de17c-a0ce-4730-bd46-ae1acca46504	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
50cf09a3-0843-4a1d-93e4-b6216ed74d25	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
4a32eaca-6ff1-4639-b9ae-6a107639259e	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
21864e3b-ece1-46e8-8e97-bdc97b2766e2	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
208a04f0-026a-47c8-bd25-0a1db52cd7c8	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
6f510aa7-0bf7-4f38-b2a7-a18b68060269	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
8dedc517-bbf3-4e8b-839f-6a49632a0b80	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
8cc586c0-41f2-4015-9dab-0747dbedac66	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
f08457dd-e1d3-49a1-952f-9b4c775b372a	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
5760c6b3-e820-4454-aded-9d7c38d3119f	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
00a10d19-a146-4735-b492-b2b2f7737eb9	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
a3885fe2-83b3-4ef3-8754-1b15ac08a72e	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
fa925ad6-8008-48fb-9b07-b957a91cbb1a	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
1ac82050-c94f-41ad-9856-0056dea56c09	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
de85258c-7582-4c6f-b309-bbc552846a47	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
0d8c8843-e62a-4c9c-993f-2ab030c700f1	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
1f95806a-9119-4e24-a538-4f6dac862707	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
8b17def1-8ebf-4162-a0bc-7381f537332d	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
682a687a-caaa-4692-a3b3-49b0e19417b0	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
af214a49-a20a-479b-afe9-6ccfb7b78437	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
b67689d9-6f7c-45be-9682-d6a3fc13ef88	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
00012b12-eb4e-4d50-b4d6-18d969de07d0	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
9733c608-7bf6-4c72-8d6a-909265bb65af	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
5bab30b8-48a7-4bd6-b50c-fdccae81eef6	b54d4b4f-37e0-42d5-a409-45df301eb14f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
5e1adae3-12c5-4017-a2a0-ddfef9d7496d	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
ed7c1f01-6135-451b-8053-cf9fc13c5a19	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
3558593a-9abc-41bc-b622-272505229f74	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
b9520a4f-3502-424b-a50a-ebf3bb243258	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
6c63b6c2-12cd-4ff9-acf5-362a2f9913cb	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
ac58d0cb-202e-409c-8baf-afe249fd6ad9	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
862a5e01-c559-47a3-844e-a7434ef54707	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
f798a05c-feef-45c4-a42d-2021763a46c6	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
78c78e17-8a07-4f0d-aa6d-32b04ccd9aad	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
2d9da100-760d-4b3e-b776-a06f7c888d47	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
ebe71c7d-2180-46aa-81b0-af264285f34e	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
ce2b8efe-ec25-4eac-96ce-a0634503d101	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
e0afdbfb-e88e-4e44-9e7f-f8333071f8e1	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
d0da9002-b6b9-4a1b-a12e-2cc45b76eed1	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
a6bdbaea-dec5-40d5-a760-c1851cdfa94f	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
437eb1ca-42ae-49a7-b83a-54014d8a5cee	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
42209209-d8e7-4b9e-9b45-8bd386c02d5c	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
df1573fa-d245-4003-8310-0d5bec3c7557	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
15acd428-1275-4619-a176-84ca9abefe43	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
2082a819-509a-4591-b265-abf831d3e893	b54d4b4f-37e0-42d5-a409-45df301eb14f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
c9f7e64a-2308-4023-ade7-45cad6462384	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
3eb94139-1091-469f-b6a0-2325ac27c536	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
b27bf13a-d2a7-45e1-b125-b91f66d8ead2	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
ba151421-7621-4707-84c5-d431a3d387c9	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
6a8054f9-3c0b-490a-889d-c160c188b244	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
8bc935f7-549d-4717-8a6d-971297e153b5	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
d908f9b6-59f6-496a-8c16-7df3eec662f2	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
79d49841-d695-4d3f-b802-cf72f979023a	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
d3e3d753-6c51-4f34-a728-4748c11325d1	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
39642131-baac-4675-a64b-cc5f4c20685d	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
027824bc-ef57-4bf6-b37c-e827dfe88b6a	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
4ba1b569-c9e7-4f9f-8dc7-4ea729d7d521	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
ae03d5a3-de20-46f1-b4a0-4acb78a16096	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
46345f36-b2fa-4098-aae7-9a841abfdb5e	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
7b43a83e-26c5-4c5f-b3a0-369f413f708f	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
7fd9b772-fee4-4222-ba54-0236d87e4478	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
546a7fd9-72e6-4e48-a732-0a770f52a592	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
1efdfaa1-086f-4f7a-8b5c-1ab25d1b7556	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
b50abe49-7b9c-4c51-805f-54fce2fd26a5	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
13e2b391-8d79-44e1-b6b8-edcb7696fcae	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
1e83a92b-8c1e-4584-8c9e-0ab4182a87b5	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
bd340fc1-b285-4f95-825d-177bab800f12	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
c49fdca3-d259-42e5-8c96-33b73ced4ea1	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
e2566edc-7f6a-492b-a3f8-f7131d8a55c9	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
0b903444-ec36-47b2-8323-56eef0c7044f	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
56966ce0-6f65-4b0d-974c-63c21024b77e	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
e92d25b3-6210-47b0-971b-6e144f409a1c	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
a88a44bc-e11f-4e95-b3fd-7367cbf22798	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
69e584ed-36c5-49ce-b3e2-01d2f31fe727	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
e656460f-6af3-4a69-8529-c280dbda7f44	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
7939e49e-66c0-496c-ad37-cad992d80d3f	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
89b746a4-dfc8-4d20-bcf2-f924940d8dff	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
2d587cb8-9b74-42aa-8ff4-b79502116b6e	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
ddf14bbd-aa0f-4226-8da5-79b4bb02cb1b	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
be472f09-6e4f-45f3-baef-daa53f0e7a4d	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
7d865132-8add-468a-97cf-eeba48cfcad9	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
06391902-4dfe-4022-a677-7a8fcfe19ee6	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
1b2b0503-dcb2-45fe-9608-c733fe5910ff	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
45eb68ad-e6c5-4723-b490-405cef97b1e4	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
4acba5a7-e988-4e11-8959-130be99167e1	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
95c9017e-1682-440b-9620-f7ebc124bece	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
7ea45496-a7f3-47b8-bea6-2fb6c9fdc518	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
17569ed8-6d9a-4cc2-84af-7312897531d9	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
02ba4d33-8ec1-495f-aab3-13450a4392de	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
b0a61660-bed7-4c37-ba12-14710e34e5e1	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
829d6e85-236a-4b0c-a566-4c3d9fa9bd96	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
06223083-ed4d-457b-8680-8072204918a6	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
5200414c-4aaa-46d1-b8cd-0f4f5adb372a	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
bb820d7a-007a-4e43-afa5-769a6e1c2690	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
8aef205c-73fc-4924-a366-7110ce4f36fa	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
3cd6dded-835b-4576-b32a-d2b850e83673	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
07faff1e-d75d-4f45-8474-2d353025e47c	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
1c601163-6a2d-4b38-be59-38bc27ba652b	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
04652011-89af-4ff6-865e-b54c8bc78197	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
6d2e0b35-6918-42ba-9eae-312f9f2370de	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
aba2b09f-fcc3-4c64-ac4a-c563b349dddb	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
deb631b6-0751-4217-af26-e4fa006d5dd3	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
cfa92c20-8c1e-4cd2-baa5-e36d6dfd59de	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
6c032fbc-2523-4aa3-8b6a-d3fb752b4668	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
2b3ef4f6-9e9a-4e8a-97ea-d574ead41dfd	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
7e789097-0964-4ab0-931c-993db4b3fa50	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
fdaadbd9-7eb4-43a6-b815-f59c58f006a9	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
32a7a1f7-9ef5-4a2f-bd85-ae324e61b76f	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
d9c600ad-3769-4421-b491-0119f5c20d72	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
5313f5f8-a975-4377-8f0c-c204accf819e	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
5814ab4d-f293-4859-a11a-3013c4dd6675	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
ceff1e92-ad75-4a1c-a0ca-ae7396967963	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
d5c2b6a6-d4dc-4ef4-9e3c-9c7a3e279308	47339f7a-abb9-4618-9f21-14ba380d5425	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
e357f05a-3faf-48d7-807e-c92e9c6a1e96	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
e654b26b-76bd-4de5-aa9b-fd56fbba9563	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
a231bab2-d582-439d-be77-5d60a4a2fd0d	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
c97b0bc0-d491-49aa-be9c-d9ff9c30901e	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
0fa03009-0f4f-4b0c-9395-11f121daba7a	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
79d2bd8e-0ac2-4f1a-9f3d-fdd820fa46a8	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
ed24a4ea-9e1a-4e26-8b54-53aa5fb9fa0f	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
fb72148a-72d0-4b8a-82a3-67f61e0fe743	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
d826ce54-9b04-40b6-999b-fea9b1480a54	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
9def84e9-cee6-43d9-9d94-709a4a4f4c34	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
4e7e49df-1b3d-4856-9307-2cdbfb8c6bc0	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
bdd1064f-8440-465f-916d-9116a9465eb7	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
c83a04a3-b176-4fd3-a2b7-9a4ae0edc047	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
18849646-ec7a-42c3-8ae1-39e94b21f7ac	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
2b84c646-56c3-407e-9247-38547eb3b373	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
4ba8722d-7cdc-4427-a421-8590cccab5f2	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
409c83e0-db8d-47c4-8fe8-a4bf7428d370	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
edc1996d-b6df-474b-bb4c-55f2b3edaa94	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
82177606-f4ba-4a48-8d24-7e74d6c58928	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
1f889de2-2e22-41be-b665-da13d44be288	47339f7a-abb9-4618-9f21-14ba380d5425	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
523bb3b7-32ee-4122-bfaf-18a3106203f5	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
73f47d4f-41aa-40bf-9354-c55566385a41	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
44008570-b0fa-4eb7-817b-79cdfb150681	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
855fea11-26ee-482b-991b-49e89b26e2b4	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
8dc5ee25-c633-48bd-9db2-fccfb0e6ceba	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
0734aafb-9186-4c4b-9035-b79fcb1fafa7	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
a2adf2ab-5338-44dd-957e-2271d4fffc8a	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
fc6af95c-92fe-4a12-978e-575ed5c81afb	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
f9505890-965a-4fb0-9553-a77cf67eea70	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
99bee0b2-2c73-4249-9d35-d86f8bcaa664	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
bb62a546-7a81-4aca-aa62-26117aa5cf0d	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
23a6dcdc-cf54-4bd0-ac2d-9f861873f101	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
6aebcedb-e960-44cc-8f43-87e2426926fe	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
f96e10c7-10e5-4f31-b175-60d728caaf3a	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
cb1cbf27-3e9c-4530-bb83-10422725c351	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
67b8c3d8-c1d8-4355-9a7d-668cf0f088b8	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
47da2664-6a39-447d-9db0-e5832ec3500b	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
dfec5182-fbdd-4ebc-83ae-baa6abd0c884	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
f3f718f9-9b10-4714-979c-566bcc8bf886	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
72010f94-89f9-4a5b-832b-0d8be2f0d16c	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
0ee24ea9-8537-4cb0-a36c-8ef03aa7b91a	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
9d0de3cd-726a-432d-a01e-8d5414e3997e	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
804401eb-a226-47a0-bb95-b4b946adfc41	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
8a6fa221-8f86-4290-8701-3a4a3ab060a6	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
69befbfe-c755-4211-8311-63b48e80a8ad	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
9259a849-9072-4ee2-91b4-33ea1c9e3f8a	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
708a98ec-5eff-4a5e-a601-e503d87a07f5	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
a015a359-2b9e-4a26-9d91-558dbc7df4bb	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
00ae8a02-a4f3-4ebf-a398-876f7d33b8b5	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
d1279daf-5a16-4ca7-97ae-427e7a0c7dec	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
924818e5-be11-40da-a398-5a237f6544e3	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
ce68dab3-83fb-4354-a345-11f2bba74412	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
f9dfbb82-0550-43c5-a5db-e26f1c3a0fdb	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
24a90a7d-fd9b-47c7-a0e1-6831cac97640	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
a46f6fb0-eff9-42cd-b263-f9998e335a88	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
d2587046-c93f-4472-9e48-c32c5868dfd2	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
7a00d87b-a22c-426c-a92c-29853191e133	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
02cb91e0-4ef7-48f9-90f4-4fe6a11b4135	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
667879a9-921d-4153-a1ed-90f097a3d6d1	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
a225d123-a170-44e1-aa3b-7bc159c81e3a	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
29afe659-9b95-429b-96f3-199c8aae7d46	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
0c0b3166-6590-48a3-97eb-fe7e1e5736dc	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
4c5dc690-cab5-453b-a876-48a881deee1f	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
43b9d18b-5889-47aa-9135-31b02adc6666	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
cd32acf2-c3bc-45d2-a21c-6c8dbd59ce93	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
f8cf7a54-c9b5-4409-be09-1fd46c804215	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
6ef7348d-248b-4235-8375-60eda8d4607a	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
946b270e-d2de-40d4-a08c-353dccd7f23c	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
d20e9470-d5b0-4c82-b4ce-cd3d310ef82a	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
4a12821b-72f6-4937-a10c-37cb79bc8231	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
e12c012a-d0ff-4852-9bc7-b94645a53fc8	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
201a4b21-2e65-4e4e-a3c1-54fa33833334	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
948d0a37-73a1-483c-ba62-29c9746d3ac3	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
2d29eb11-25ce-491a-b64d-43f08b12104b	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
c91d8c2f-ec8d-4f49-9f74-6bd7aac93b99	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
00f92ee5-3865-4982-86f3-80e4ae1aaed6	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
3ac2fcf3-5337-47fd-8fa8-53583048dc2e	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
36313a1d-7a17-4863-b9a6-f844165d14e3	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
8ab31be1-35bc-4342-84f8-974e704effd7	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
cbae3355-cc80-4a8b-892b-a6ba4437cb15	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
45ce7fe9-89ab-4ef9-9a89-071f308869b1	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
d1214d54-6700-4492-887a-b9f2c12172f9	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
01ff9251-ad35-41f0-9877-3d84eac02e98	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
4fde6632-9d66-4018-8108-8ed735f60441	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
3c8e0ddb-3371-4e96-abfb-b6215362352f	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
a1c746d8-7ca4-4770-9e99-b7c04021aba1	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
c520bfed-addd-451a-b723-e78e44d508cc	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
3bba9e44-7e16-432e-801c-b593efadd875	5b46e328-c306-4454-9fcb-87c021f4a18f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
89d68dbb-78ba-42c9-9b23-868127c2f929	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
e2323610-3a1c-468d-9798-e16fa754ec05	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
91294553-9a1a-4c47-8389-63edd6aa66e6	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
3c96319e-ccb4-4bf2-97b7-5dd1ae8099f7	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
02364fed-81d2-4618-a88a-007a99d3026d	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
b0b8c4c1-f7dc-46b8-bb68-27dce524d91f	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
12f39eaa-95ce-465b-9b99-40ccbf404715	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
1d031056-692a-4051-9e35-d4e18ee8ec34	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
69d88bb7-58a7-4470-a28a-c2decde37b9f	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
8302a90a-4660-4e09-975c-e785337380cd	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
c9564721-d11b-4eca-b638-fb7f2bf9f712	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
3887b691-1054-4dc7-a062-bbab161b4d9a	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
abcf9dc3-2818-4b13-b2b1-94a4bb023d48	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
0d4753e1-9f50-48b7-a101-12fd0f5dbc4f	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
4f77f40c-d7fe-464a-9d19-c2c816167394	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
a4137e58-486e-40ed-b3ab-67c5d1d85d3a	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
c0c76297-5ecd-4b09-b949-d1e94253d109	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
e76179b7-5e46-40b7-8c9f-8289049dc8db	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
9fd4d1df-4d44-4d65-a430-e6aa96e964f4	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
75cdd43d-7082-49b9-9f54-8119a12afc60	5b46e328-c306-4454-9fcb-87c021f4a18f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
a4d9806c-e154-4c94-a4e0-38ba3bbae4c9	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
491791da-5d6b-48cd-8234-b34e3ae33869	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
d904187c-a349-4562-bb21-e291bd5693ae	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
25e51ba9-4a6c-44c4-ba51-63dd30e00f0f	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
1c710cb2-2754-4849-98c5-bf63101d35f3	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
301ed1ec-8c85-4bff-9f6d-56dcb29fac3c	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
e727b4b4-6215-4afc-9081-ddf932840b82	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
81387a2d-7f50-4770-96d8-bdac0b639484	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
42ab3670-e4cf-42eb-8942-db004c07ec75	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
d30ef8f8-2c0d-4d5e-8e29-0ba3b9306e55	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
d709932b-b81e-42ce-8dc3-8ed9178e7baa	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
b8f05cf9-8f96-4edd-a8e8-801e96b2a5b6	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
2f197f1c-7215-4746-95fa-f8edaefae703	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
10850850-eea5-48bb-aeee-c09a4725c375	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
8c299feb-8972-4235-849c-b0dc2b21042b	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
f68bf81b-11bd-4fe5-a50e-3cce28fb3a0d	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
0de973e6-0ee1-4bfa-a835-742abb384797	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
8af112d4-0c12-4bab-b1d6-49e1290e9097	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
5950ad48-261c-408c-b855-b2cc5858c60b	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
c4356de2-4d88-41f3-a8f8-80b4961ce6e0	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
71fa6c3c-d61a-4e0e-a0c9-3dd94f8f544e	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
141da01d-8c5d-45ae-98f7-3518eb036416	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
67ca6722-5820-4c21-bec6-902160e015ce	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
9f98949c-0e53-440c-8143-984ab41e6e6e	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
da2d2309-c27f-4ed6-8624-2c3a7ce92ab9	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
7fa9cf75-3743-42bc-bd90-e1d1a50b051a	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
528d8e36-d351-4573-9f6f-4fb7532b57f1	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
450e5c10-7df3-42d7-b92a-631424afaad2	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
b1b0c6d9-7b51-4c7d-8495-2c5bc57b2250	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
9047540f-139c-481d-ba81-d7747daf7f44	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
dedf6502-f709-40d8-b841-924b9aca9d7f	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
e0c8bf7c-be1a-48df-92a2-70c796ae1db7	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
ae749e8c-ae49-4254-84d3-6abaabd138c1	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
78f097bd-b2b6-4aad-8cee-7961ffccb5fb	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
9636b1c1-3bdd-4a58-80d7-a016d274b41c	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
40b9511b-0195-461a-9d27-808f57141242	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
0c30824e-cfbe-4f09-bed6-4d7f4479d78e	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
de0b47be-8225-4786-b558-5b47c580a91f	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
5e6e1729-57b0-4cd3-892e-3850faea2381	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
a1ef126d-6406-4f77-977b-fbde2435672e	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
99180b3e-ad73-4a88-a41a-50438c30048c	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
ffaad01a-45f0-4f0f-8f6a-8edc4d58d6d7	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
949104f9-4890-4f89-8e89-d34d5c6e4871	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
395613be-a42b-4d7b-89bb-e03aa771b864	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
c0bb6959-b04f-4c5a-ade1-dde18a67d7b4	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
070806b9-132e-4637-ad5b-5ffcd77dd212	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
32640d8b-e214-4dc0-87db-28aef11ec556	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
a7d64510-a32a-4b1c-bbef-acf68a5543f3	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
4118f34d-cdcd-4df4-8c32-f419cd9fc588	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
332c8be9-c794-4d54-8b2e-08ca9c31d55f	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
9159c39c-a385-44bb-9eb3-a5f25ca23cbc	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
4fefd0d1-9446-4b02-a4b3-8bafc8acc391	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
7986b72c-9c19-4385-9093-f02db8565487	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
edde1aa8-8b94-416b-8640-a4bbc0e39bda	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
6a5f13a0-25b7-4ef0-a8b9-9962dda054a7	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
dbbb17a8-ab69-4dd1-a45b-3c55734f8d45	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
ab2f2e6b-af07-4768-8b41-f1e05b666027	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
b3fc95c2-7f87-49e6-b216-f192f7bdeffc	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
13e11e6e-57a7-4422-b5bf-8623b174c20b	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
9b8da3fe-d5da-419a-91ef-ce32a1f24408	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
3d14acee-76ab-4f8b-ab91-49c056236c8e	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
a82426bb-4ab2-47e2-a48c-a86da485a8e3	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
47993983-70a5-4208-9a2f-cb38817d4064	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
5ab5d3b9-4fa2-474e-ad8f-26945794a332	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
8b12e46b-4b28-45d8-81a2-238bb5c44fe1	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
34b243cd-e67e-4177-92aa-94d1439dbfdb	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
9111a137-a561-423d-ac2e-40623b5ae576	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
f5243109-64d2-4cd2-b417-4d9784793739	7b7775c6-784b-4a25-a982-4436e7198505	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
974a3ee0-2a2a-4d31-b179-4a1a947bf2f9	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
921a6359-0ec5-486e-a0c4-cd87f321c400	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
c38c34c9-04e1-4ad9-89f3-7fb734091420	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
3cd6dca6-3a1a-49e0-939b-f1d346f3c543	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
11cbfcfb-1c6c-4cfd-a968-9f8ccc14cec5	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
01da990b-9594-4f68-8f33-7bdc3a27c458	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
e9965823-0cdb-4e15-89f1-fd279c1ffe4a	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
50b1d7fb-d95f-474e-a619-554d73ddfefa	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
169d92f0-1a09-4a4c-a5e7-54f5e2c15077	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
420f397b-d12b-4168-b9c7-40ac2c2d870f	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
5c8fdaeb-4037-4534-be69-3d0e6cba5efe	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
878bc6ca-572c-4ba6-a3d6-dfb29dd8d772	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
17c772a6-9b18-463d-872e-e9f34651efd6	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
1b82fdf5-1200-4ade-be4f-d31adb6b3c8e	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
b15e734e-ad6c-4854-bd0a-88d316e1df2e	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
76d0314c-07c9-40ea-aa31-a32d7ad0fad6	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
6674e805-e021-4bd7-ad0f-74ea59e04dcd	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
b2ad2356-3bd8-4256-af5d-41b506e650e9	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
f9e0ab46-a2be-41e2-bf40-717b73d91a26	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
24dca93d-ecf5-425d-8b65-14ba0524bd95	7b7775c6-784b-4a25-a982-4436e7198505	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
fc258299-08f2-4247-8d8e-f27b3c01990c	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
fb10d40c-c0db-4862-a27f-b4248ab7b0e6	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
119d5563-2546-44f5-88d2-fe0c6b757f07	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
c2dd3279-3930-4791-8992-a52e85e06d9d	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
5c6f1f6a-8054-4051-b7c4-6e58ee93dd6b	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
8a5eb051-dffd-43a3-b64f-05ee975db25b	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
cf983423-7bec-40ee-b41e-eaccc620a7e7	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
69c470c8-9165-4b66-80a4-646f9a5c5ca0	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
b577f393-f81c-4390-bfb6-1028bcdd2720	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
6facba4c-d4a3-43b9-9ea8-beda2d7ad38f	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
b366518f-c37f-407e-bf34-56d25c4435e4	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
e8f15db2-a912-4d49-8b43-d7388cffcf3a	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
76fea14d-e0ae-4272-a696-3dc4ea5b11e0	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
98b68c1d-cd1c-4587-9fcb-bfcad5ba5e89	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
f4dff43b-df15-4f47-bf02-9b3ae269a778	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
fdf70706-00e1-45cf-8650-e0cda5f714c0	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
a3d5f746-92fb-4f8c-8995-82566d072e12	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
60458e99-c9f0-49db-9086-c3b201a5e50c	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
a645312e-de9c-4c2e-8cd0-7a095c845bf2	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
147756f6-3041-4ffb-a2ee-f6c6b1b25ff4	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
259d3f76-1c15-410c-a391-0d319c3d78d9	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
9ea8b135-1600-40e7-a89d-891c7af9160c	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
e4d5cf88-bfc5-4a83-a4b6-7865ddd744fc	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
2f946579-f10a-4b16-bda0-145821ec4832	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
c2a4db2c-8f03-448d-8cf1-0e26ab408a72	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
658a291a-9478-44d2-9e0b-900849431782	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
90f3b2f6-443e-44e0-8f25-e92805d5cde0	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
184f6c31-6e51-483d-ace0-1771ea11ac81	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
53fda236-d87e-46f5-a3ac-ab11c0688428	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
e36dde7f-b3e4-49b0-aee4-140437560bf2	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
94616296-3339-4e79-be2b-df10d73c3f52	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
bd8b686c-bfef-4ed8-91e9-034530ee4907	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
be760af1-4a3f-4c31-ac76-551677fb9982	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
a4c414c9-8d7a-4352-b593-208740b7939b	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
3ddb0c2f-a64e-46eb-aae7-0e0a060d3e40	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
afb7664b-9423-427c-9226-9fce755681be	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
b485e091-cbc9-4621-95f8-d7a44d507e5d	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
62b0a95f-bf57-4107-82dd-c2a648bfbbbe	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
5b9fb61f-ac40-49eb-9656-1863ce978508	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
9d708529-d1b4-4803-b7c9-19acddc1f46f	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
a22278b5-2d15-4d89-905e-02adedb90f34	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
b9552e84-8845-4b3a-83fd-512fbe190806	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
04961c79-f640-4c16-82b4-b592abc96d37	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
c1b402e0-eb7c-40a4-8933-6e1dbb5b7adc	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
80fd7e6a-b23c-47ae-863d-68b4b4971391	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
3e8a4d91-f6ac-4182-80e3-32a825a82cf7	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
d4395065-304d-41e8-a393-bd7c0797544d	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
33a78ccc-c5cc-4600-9718-f3968100a0cd	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
4bb2cca6-194d-4f90-b84d-79d5c7110992	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
0a684903-0f8d-4388-a694-c97c4559710b	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
8b639fea-97a5-49cf-ad03-5545f0a2b43f	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
ff071d6e-9b20-4bd2-a150-0c3c670bde02	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
16ca9f4f-4a8a-4a75-884f-152a2bc6aa23	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
c95c8848-e995-4605-bd24-b1adaf82336e	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
e8d97521-4ff1-4467-a8b5-dafa56247d1d	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
31d662ef-4b2c-41fd-a13e-8fc9daa355a5	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
97d08484-3dd8-4075-bd85-e663f27d9621	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
885b6f2a-63f0-48f2-9751-99675c83dca3	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
863b475b-9f67-4206-8a0c-1bada295bcf3	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
19cd7b99-bd02-4a70-ae80-3fc5b4623640	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
83e9a4ee-0d13-41b0-b69d-107ec4a2a90f	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
f7d54a14-e805-4aa7-ab60-aa6927585201	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
fc8e64dd-0a6c-4d03-9735-7b609bafbd5a	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
02fe37ad-d633-47bc-b000-27ef52323445	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
493c933e-58d5-4b33-b299-f85eb8f54c60	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
e32b19bb-fae3-4fc6-9d98-3d42bb25be84	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
dc9d5d10-892b-491e-b2ce-6b19ed1edee5	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
17d4a1ac-a2e2-418b-89e1-d4edc6091a45	23a2cc24-d621-463b-83c7-4079e33b2d69	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
d902db59-50e8-4897-a020-28a631944b1e	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
00804156-7d04-405a-99d8-b0c47c404008	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
66c51e55-34f8-4bd7-88a4-74317c8c4e8c	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
7f7017f4-8bed-4f12-9fba-76e8b07dabe9	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
82ef6716-f82c-47d7-86d7-66de6e692767	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
5368828a-b4ca-4759-808f-8cb793eaf9b2	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
385d3025-889f-42f5-9ae5-71a770c30d79	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
015d1644-75ff-4d11-9b39-0cf75bd792bc	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
e66f80d8-3df0-4d6c-b741-6c8ee65e90b0	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
c3385f06-03fe-4466-9b24-22b15c2ca601	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
2cbc98d5-c4f7-45c0-b727-1a5ff6fd6f47	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
64f6c330-42e4-4c61-b0d2-a3ec7d5c72eb	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
800b0c51-6bf1-4bd4-af0d-5147004d045d	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
8289ad52-2b91-4e46-b672-66c5f361586b	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
d74635ac-077d-4c89-9e2d-cadfa929c326	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
d1ccc5cd-9bde-49f6-bfb2-4ad47fe4d0d5	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
63680f45-f392-4dcd-9812-3c7786aff779	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
df5b717d-1b84-468a-a320-16c1e63ed5bf	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
60320729-b131-4afb-8ca6-092191210283	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
717df918-6723-4385-8348-cef8463048bc	23a2cc24-d621-463b-83c7-4079e33b2d69	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
39ad41d7-5eb9-494d-9538-0b7913e82e23	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
04ee7890-5b85-477f-80cf-d7649e6c58ca	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
51e2d844-cbe0-453a-9c8a-b7691d550a19	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
69b66484-3355-4c92-a46a-d3bf53f4a88e	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
427c4951-d83b-4df4-b862-62ebe4c1de6d	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
db8be657-722b-487e-a4eb-0b512bd7f3ad	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
1a0548d2-802c-4d5f-9501-5d30cf5c7356	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
a1545445-8068-4fed-9ff9-223e8df9af9e	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
5e72f6ce-6c56-4325-8868-c06babab56a6	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
bab0a351-6343-4857-8847-20167bd872ef	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
eec82ea7-7aed-4de9-9922-58f47cec70e5	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
7775d3db-1121-4fec-8385-88acca01efb5	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
1e93add6-d295-46fe-a8b7-5bdc12d82df2	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
da83d7c4-37b1-465a-967e-5fcb0c45c9f7	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
db90d4c1-8aa4-4b3f-815a-986fa0d2c0db	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
9dde4227-a781-465d-bd62-ce4c80ca67bd	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
bba121b8-2a8d-42c3-9eba-063fea29231a	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
b7857212-fd14-43e9-9154-a95e67e64207	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
8abd461a-2ca8-4530-b575-ffd18518b9d4	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
a04d4e21-7c86-4596-a3ee-3d8eefb4892d	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
ed96fb2c-8e12-40ad-b3ee-e645c2b181c0	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
e9f668da-c851-4a58-8517-a24acd2fe9ca	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
497a029e-4b24-40fb-bf38-43cfe9cf1244	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
d523162c-d060-411c-9918-b0171d6a1a4e	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
f2a27d95-a2ae-402f-b46c-5a2be5080122	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
1225ba27-809d-4262-9230-1a5eefd53c48	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
f888ee3f-23ea-4ade-a487-68afe5f645d3	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
b9f020b9-afcc-4c84-9684-7f4bb5b36c59	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
27985730-3739-4d20-85b6-d3e0e2edd410	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
7a77331d-e6de-431a-b030-df0b2c9cdf7e	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
15086a52-d41c-4edd-9939-2c36463bc450	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
3ce45067-049e-4605-a52f-5c1b0a452196	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
5ffb7da3-7fa8-436e-87b6-ab21e623521b	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
b6a98db7-ee4a-478c-9066-dc3c0ee1d4b7	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
8589329f-3d38-4026-8296-5721aab0ed77	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
f406f2d9-7a0a-4996-8b94-0012434f18bc	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
1a5d66c5-c6f8-4b08-a8aa-aa0f09b3721b	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
e9a8e181-ef67-443c-a9ac-ecdd768a04bc	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
19be1653-23cc-46b5-806c-5d896416b0bb	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
dc52fe49-a188-44e8-90c2-03186f1fd5be	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
bb286272-f3e4-4ccf-8637-7d3e7aefa03c	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
ad737dac-d958-4f8a-b444-c462fb50afc2	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
ec79e696-718c-43a5-84a7-f41e4fe5b076	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
ff807ddd-c925-4cbe-a9a6-8728f4f8919c	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
c25bac48-ee5f-4998-9605-24fcbfdca94e	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
c3aa1ec3-a842-4268-8084-8da53dc7876e	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
629ec3bd-7ca7-4ca0-a7e9-5efdb9b92210	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
00f2366f-1664-4256-9367-a24f61302634	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
3298fc18-aff1-45d3-9171-c08e3381842d	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
91b24af8-adea-4f7f-9d79-2041ef1a0672	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
a6ea2d1f-2532-4304-97ed-e901e18e8c7a	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
c97404b2-3097-4703-84c9-7e540f738498	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
06c94ba6-6b62-4b15-b37b-8dde5754a526	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
807acb0b-db05-4462-a1bd-39456c44fafe	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
ebe77f10-5e80-463f-8fee-2efb8e4a8ff7	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
9fd6070f-fed9-402b-8adc-c79826b88a2b	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
5e8e86e6-2087-4640-a97d-961ca1395d6c	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
34d217dd-164b-4996-a79a-f52e1dddaf6f	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
3e1759b3-fd23-4cfc-8664-c2b3c67d7740	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
f4ae948c-1bd9-4f2d-b364-f6a7854d26b0	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
649a8513-28e9-4577-bb4b-cb9cdba0eda9	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
6397ee8d-ccb0-4e02-84d1-caf9009feaa1	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
820e3b1e-99f2-49e3-9dad-adece5c7e5c6	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
a4bd9297-a789-4017-8eff-0f7188f0e90f	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
8798db1f-39e9-4056-b47a-0b84ea1e6ff3	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
f24e9072-ddb0-4eb2-9c6e-de64355b96f0	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
942960b2-a512-4c6f-878a-57b3fcd43d8a	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
cad9acba-ff5a-4ff9-a064-754815477515	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
8350f219-aaba-4a0a-a4cb-de94ade6c265	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
68e7d3e1-5006-4198-81a9-31025b3eabc2	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
7ca2f3b2-90a8-4910-aab3-bf78f6b1f0c2	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
e5a33464-60c5-412b-8e53-3d7f2aaa3e24	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
3bd6023e-fa4e-48c5-8a1b-cd1e74d03926	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
b92d7666-699b-4d7b-b47e-e3151d3b9cf7	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
ba7a7e47-09e7-4e86-9b45-98de7ff8eb32	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
44579beb-cbcd-4aa9-a8d9-cddd7845cd76	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
1a26208f-f2bb-4d7d-8889-0ef1a0bb8b53	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
7d169a1d-f2e6-432d-9d08-1e0f25358c70	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
992aabd4-a4ec-4469-b961-4b8bbd4091bb	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
e143fc99-317a-4277-b0d3-883b12c80f3b	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
fbeda662-41ce-416d-a67a-afbb7318f6e6	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
d73acee2-ebcf-4f1b-9fd5-644555ce49ef	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
165cb7d2-a7dc-43ff-8e79-bc32012c3ed6	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
f94fa37b-bab9-4192-bc3f-edfa2698a2f7	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
3fdb0cfe-3e46-473e-ac46-b7ab4c17018b	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
b9b5693b-02d8-4487-869b-b58cb66cee3a	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
ca12c352-8782-4040-88f5-0a3c38c05dcc	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
12b2cb8f-233e-4812-85e5-1649a04baa35	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
6c88fb68-70bd-41c7-8747-0a35e787a1c6	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
4979ea4a-7371-4faf-b4c3-a4208e2f4e17	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
ae46c891-cf77-4c14-b493-d816fcbd9b6f	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
2e6738a1-d0cc-4d23-bfca-dcd49bfe1b65	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
cf668acf-7c4f-4b35-a57a-c70c575f0f7a	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
ab23922b-d3db-4574-83be-d3ca8f2fc9ff	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
b415b8e1-00ba-43bc-b826-73f40bff4bac	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
e7472588-4a93-4612-9871-3477d7ad3a1e	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
5c25d785-193f-4d69-9eb1-acab8969bf4c	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
cafdebfc-598a-4b52-81da-f16db6bc9834	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
4bcd8f93-4a58-488b-a3e9-95c54c2fc732	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
ec5862ab-e0d8-4f3f-baaf-301ba67c5d64	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
ec3cc3a0-a155-41d4-9c62-08557a02325d	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
0c8e9cf5-76a6-4a98-bf97-d7bfd6d6b101	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
6f7e91a9-6a0d-4bfe-95fb-da7dc7a11229	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
d72d9fea-7686-44e3-bbdf-25e342cae18c	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
ffe7ea46-f309-4d39-8b01-b48e48663db3	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
b4df1135-0d00-4822-82c5-75f045054e40	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
295f2b17-2a35-44d4-93d9-e2ad8c2bd5e0	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
b5691f32-761d-4dd4-8395-cfd9d96547b5	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
91d033cc-b5cd-4a7a-a416-3b8988f92c05	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
3e95389e-b1c9-4c0d-ac41-b2c52f695472	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
d3911acb-1d2b-49f6-945e-30d1b101c70c	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
838c08c0-39d4-402b-8efb-e64c3978a05f	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
109dbfa6-a300-48d9-af8b-1fbd99238d70	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
a7e7a7a9-0d45-483c-9f80-de9690a0c30a	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
b1ab902e-b101-4255-8f00-cdb64cc17c9c	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
c5b0c0aa-5837-4930-9ddd-9bc7df278c7f	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
86c28183-e874-4700-bde1-b3a8d1d5d2aa	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
46803f99-e4c1-45a9-8784-3b333006cff2	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
f06d17ca-2683-41c2-91a3-29c8c7475f2e	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
1d7aaea6-9372-4ea0-8114-f032d501b9d7	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
e6658edb-f65f-44ca-ac72-f4f4a394c678	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
02dff068-5528-4966-87c3-ee277924b3cb	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
9a0b64d8-a277-4a0b-92c0-97d6d978c8d0	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
05b83689-7bdb-4f4f-b38b-fd203850233b	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
8fc71976-e705-4223-a980-def011b093cc	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
5803ac2c-2490-4fe9-87fe-487bf5212078	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
31e6e34b-7bea-4f53-a67c-bf2e43d5ac71	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
8fc95ea7-7df4-476f-a0eb-79fc519d08b4	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
4a18e563-afea-4003-8ac9-283e0088370d	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
0a19df31-ad29-404f-9a08-c12f1f948c70	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
c5373e22-3923-48fe-8fab-ad8af7854cc1	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
c570c74e-685b-4911-b264-6b8ed5e6be9c	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
81b5744c-3a22-428c-9fb5-a741ca7616a2	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
ec1bd34a-585e-4cb4-926f-d2a137511c5f	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
f9d5e873-8ee8-4857-99cf-099d6d732297	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
7612f19c-79f6-4c45-afc3-8783dabc65e1	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
6b8e6ce4-2c57-4b44-a2ae-3be621380fb8	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
6c152c40-89af-451f-b1b3-52b95c6cfa83	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
029023ec-320e-43cf-b3e5-c4dde39bf00d	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
3caa0b32-5623-471a-b7fb-c42403aace01	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
8f536888-5246-4492-a642-1ac8e6199f4c	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
e9dbde3f-e497-43c1-ac1c-6f1537a3c0e8	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
edafe85a-6b48-4f91-8ef9-be8fcc128293	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
ef467b7b-691c-45d8-a38f-f27d1f8f75c3	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
f9d46ab0-3b37-439a-8426-08af85f302ee	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
99a38a5a-f3ae-473e-affc-68de5b247f10	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
063b739a-72f9-447d-9ea1-538f3e1fce11	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
c3ece45f-472b-4009-9c23-ac22f82df66f	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
85d87ad1-9b0b-430e-b097-bfbd67a56729	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
d40fbf8c-4bac-4748-a3b3-3f6c02b70323	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
5374bdcf-6248-43ad-8877-5135010e7071	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
a8e91d6d-f094-4d93-bbc4-505f2ff92cd9	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
68bcc2b1-c2a3-4461-ace3-7b337391440a	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
df9650ad-f942-407a-bbd2-31a7d330d70f	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
38b36e58-19e0-4484-a145-5f1420a2978d	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
30d20ee6-094c-47d9-928d-e3e340c4a069	6ca0280c-04d3-4615-8dce-04a677a2da42	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
2e382696-ad05-4330-8728-069f568d853d	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
4e654189-9c73-4a0e-81b8-964ac6d0dcaf	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
a1c3b21d-02f9-4322-8878-edbb655db796	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
fb6888a7-02f6-4409-8114-1a7f5433ae56	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
3a4deb65-392e-4481-b7d5-0e006183fe97	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
e466e37e-044f-4e24-8d95-e08900052a20	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
36373a85-fee0-4d0e-b98e-95691b296cee	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
7a44fa6d-17dc-41d1-8ec9-24a9223e2cb7	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
43a591b9-dc48-46c8-85c1-4354a5e1780b	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
3f496ef5-4456-4e39-80df-b168dfc4a41d	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
f35d7825-9828-4b0f-acf9-217cdcabc91a	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
e133328c-f57f-419e-be38-c47d98e6b30c	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
9dd68a54-aec8-494f-a5e0-e31abbf17142	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
05a0d746-0b74-4b16-845c-f1a5aad6abca	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
47adb146-971d-45ab-b39f-534daa05b407	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
ecb66e67-1b49-434d-9ded-d229bd0e6524	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
881e79b3-e85f-4e04-a969-65800f73aded	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
fe50c27c-4efd-4090-b2c4-93d61fb2441e	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
a4d1ed3f-4655-4ab8-a1c3-6e29722c10ac	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
2d3f0920-0825-434c-951e-439305caf2e1	6ca0280c-04d3-4615-8dce-04a677a2da42	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
7cc8add9-24ad-4352-bb19-e9c5beb6f055	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
d6d19f4d-9051-48a2-ab8a-dfeabb12fcc7	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
53c16133-6958-4cc9-aaa5-2a94dba71cd9	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
abd344c8-ebbf-4cda-b88b-1d497d126f49	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
412e14eb-99c6-42a9-a3a1-c3cee5ade49f	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
eec3dd52-61ce-4883-85cd-cb164f154a65	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
41770b22-6148-4607-80cd-0b9e3c4b69fa	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
61ba5de2-3d67-4d1a-9af8-8ddce2f6ab99	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
ae2596d0-9ac4-4884-8894-f58dbfc0ce8d	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
13e5a0e3-e082-490f-b7f2-7dd65654798f	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
34df1d8c-21e9-42f0-8fab-754e992752d9	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
b4b0ed1a-74fe-4a02-8dc0-e15df9558884	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
ff48b809-08f3-40e3-a9c4-7f92e8d6a810	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
fd5eb376-466b-44e6-ad18-b98e8c3f5313	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
9758862d-b71f-41e7-93c0-c190202a1238	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
e472dffb-347e-4f56-b7a7-b9df409eede2	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
3055c77b-233d-434c-b104-a93db05adcd8	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
b1669cc6-b17a-4683-8252-1624197e3420	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
1eeb31ea-c3a4-4061-b613-848ddd1472b0	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
4ac7a8c3-ef18-4675-994e-e37ebab48fb6	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
dc52f9e1-a6c5-4ef4-9ff0-fc73301e471d	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
28cb1469-c3f6-4dfc-baf9-8beb46134d36	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
fc73c402-1e7c-4b9f-bfcf-54b355c88d76	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
8a17e40c-ef78-4f0f-806b-3fe02c67f886	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
23fa4304-dc55-4a1c-a015-dd2c158c7a63	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
db2c37d1-f2da-464a-86a6-3609460b6c86	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
48dd5a5f-2da8-4c57-81d0-84b0ffbd4be4	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
19b30064-07bd-4c8f-832c-538689cb0f84	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
dcad2209-f6d3-4031-a372-11133eb368ff	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
a974836e-5ac3-43d1-aa2b-2d108e8bd434	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
e5bbca4e-3f95-45d1-9dd1-126a5340e6db	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
50bb8688-6a62-4700-bbaa-04c08450b4e3	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
ad1ed8fb-462f-4485-ac74-f812ec3c7d23	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
2c296f16-d1a5-448a-bb17-9e54b1357190	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
31df4008-e300-437d-95b9-a160f463d7af	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
818e3b40-7089-4d3a-b5a5-f76b72d79988	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
f73376a8-1a03-4609-b28f-da85d86deaa5	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
18507c70-0679-4614-a503-aed41323931f	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
2b8452f0-abaa-44b9-a949-a4c82b85b2f6	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
ea2ee725-bacd-4f7b-bd43-cb64ef6c31f8	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
a9dbb517-f0ee-4d35-b3f1-9a8f481a97a0	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
08c05bc0-c592-4cac-9f7a-6d8b288c6c73	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
6378bcdc-b861-41a7-bd95-e6e8d04dbbbd	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
6df07090-7e43-42cb-8caf-d983eb75f6ae	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
a9772f30-2298-4bac-a7dd-beeeae4cbadb	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
9235b3e3-878c-4679-8e9d-9f188363becc	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
2bc9a5ab-e377-4769-96d4-0348e3c1f0ed	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
ea434fd8-a184-4705-bd75-a2597f4a4e3d	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
beabf817-c29d-44f7-b0c0-80fda64f2ce9	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
f5dd2129-8920-4232-a3b0-c3db6f74cf5d	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
b7e9e80e-a563-4cf3-a473-6d74a92dc110	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
625806df-6c17-4511-98ed-65e579cdd025	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
143205d6-0c3f-46a9-9844-1d425c434fff	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
ca36770c-8021-4a0d-8d0f-d3ccff8de3e9	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
0e4677eb-e1b0-40d9-85c5-25ca4f99296b	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
2c22657d-e7b5-4136-be5d-0f9f56410098	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
ce26c14e-daac-457b-bc8b-fbcd12f691d2	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
67e5e8e7-5af1-44b6-a850-2165ecda9e6e	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
e9f8f3aa-911a-4b89-8d90-1f24e6a9b0da	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
81e62a37-fe31-40c8-bb7c-8dab2f3ed109	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
568cb507-d89f-4861-abf6-dd0ee1ce712f	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
29a2f745-db61-4225-9c08-cdccaacf9279	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
8c62b551-7642-4517-b9f8-a40ba323f655	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
27d7ad01-3427-4fbd-9454-a20f9b75722b	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
afc5064f-9306-4820-912c-9c1814116663	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
b8b80e87-f134-4a11-81c2-74494dad681c	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
3e7d7727-1c2e-4d07-bbb2-0d542bc38943	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
1f97ff73-75a8-40d8-aa11-90193c8e39b4	36bfec9f-ffbd-4853-b610-252421f84fdf	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
eb8065af-473b-4b71-9ef5-83594f6edc36	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
91ed3b30-bd2b-4e2a-b610-a131d412336a	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
25680922-dd61-44db-a80a-77ee2eb0e239	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
164b11f9-4760-4852-936a-4f804cc00c59	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
f49dc7af-f9ec-4ea0-a8cc-da26aa97f729	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
f04f8a6a-8ba6-4312-a967-e5040ba2efd4	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
f5e9ec30-8a69-4e04-88ae-5f4297fe4bcc	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
3f015205-59ed-452d-933d-1e71cc29fa75	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
a5395ecb-9a73-41c5-a9ef-ae35e477d965	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
f629ec94-a4c9-41a0-9253-f4ca75ff134f	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
26f77bfe-9264-4c75-b1f0-cf539ce0f625	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
b4477bb3-99c9-408e-9218-f61a5d3b5120	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
bedc7ada-9d62-4a1b-9fc8-519795ddaa67	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
caa3a301-1590-4b65-a296-60bf6b7f9ca4	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
888144c4-172b-47b2-8cff-4bc208f92a49	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
758a8ba6-fdee-4e20-97ab-0cfaf6709b75	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
daca9a9d-755a-4a53-ac61-0d2fa745604b	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
7214c3a8-7b06-41f1-a9aa-8d8b13ac93f6	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
6fc3e3fb-ad92-4054-b03a-6d52920a60be	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
453b52d4-6071-459f-b316-f1a47e45c2fd	36bfec9f-ffbd-4853-b610-252421f84fdf	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
41167372-b130-4d7d-af6a-472cb5949e4f	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
82b5f207-13b3-471f-b052-dd745a9a763d	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
1e9b7a80-c211-4a67-b7cb-d05c1c4761a3	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
698d4058-232d-482c-8460-3267538512ad	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
d1f82f68-2bc6-4d70-8cf5-e415d2f984d1	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
b78899a4-8508-4522-a6d4-0bf1e782f74f	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
89fbcd7a-1164-4eb6-95f2-314ce48b875a	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
ee36406a-9d9d-4571-b3e2-4df0c35b43ac	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
1ce09068-aa79-4f17-950c-4784c229ce45	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
9529bbe2-2424-49be-9157-3305bdb34c74	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
27551496-c25d-4baf-844a-c596877c503d	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
2ac74beb-d3ad-4ea9-9927-7eedaec4b844	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
9f66a214-16a1-48f4-9845-d9f03c55dc94	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
6485e5fb-882b-40ef-a6a9-a8388a8da4de	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
4fb2f0f8-e9f1-48dc-9297-6b0400738454	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
e2636877-38d4-44f3-8e9e-7417a53dc360	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
3134e4bd-c6e6-4688-908b-b6b78eefed67	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
b708e828-0fa2-48bf-a583-8b1736f4fc52	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
39277323-543e-4a9b-a581-eb7479276504	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
3e0a25c3-1497-476a-89a4-23c7e1198f31	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
de207424-f6a4-43b4-b2b6-8b59a50aa571	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
8665ee70-9e11-4ec8-8954-0e6b9da86c18	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
6e9cbe09-304f-469c-a5c9-e87483bad94e	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
6a4e4d50-e1b4-401a-8ecb-6e026759ed62	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
24e2b469-e692-4e1d-8367-31d3040eec75	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
7a55c40a-09af-4e08-b8ac-5a11bf595a33	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
fc19ef6b-0479-48c9-b2c8-b9eba1e41edc	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
777cf73c-26ea-4e8b-a320-5ea90b9f4bde	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
0c977373-25ba-4c97-aa81-7920491c97af	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
2a3fe579-2256-4994-a77a-8c1b7c8d9b27	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
4dcf37db-4781-4661-9564-d3ac5ea06006	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
380b8fbb-158b-4c98-aa5f-ea373920acda	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
aace9330-1317-4ac5-93bb-2da75e966aeb	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
be11093a-5b70-431a-9963-fb6db9172406	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
f8737417-8d56-4c0e-9e6e-ff27017ed4b1	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
2665943a-4c72-4ded-829d-8aea534ac45c	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
fc761e07-a7f8-4918-b0db-4095d146eb10	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
5e690837-37c6-459c-9924-b03ff9810ad7	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
65f484e3-3f70-42bd-a768-0da359cc9342	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
0a3794de-a035-4c84-b254-7c2fdf53bb9c	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
b9d10c8d-d5fd-4697-a443-33f3de4befb5	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
55e61175-fd73-463e-a71d-433a7e2b08f8	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
b88d8d5a-e503-454f-9b21-f72dfa44df54	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
5e76e6d2-ca65-44b4-a9d9-df461a95e924	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
2781377d-b04e-4570-9c0c-8264f733dcb3	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
82b44aa7-1e63-4099-b79a-182aa77dbc83	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
3370a4bd-cae7-4a2c-8884-af98f699eb4e	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
4d142f83-d081-4844-bcc7-086acc43418e	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
01524367-9d0d-4261-89d2-c89e8f331c61	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
6aef7e97-3e4d-455e-8ed4-f64c8758e8d7	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
b62052bd-0303-4908-91e9-b489f18fb8db	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
eefd855a-9e17-4a5d-b875-e8f373f18f65	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
668fdc28-9381-4b4c-b314-5ad6accd79a4	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
f2258ce6-3c65-4fc3-adbd-11dc18ff59d9	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
cc6a28b7-1c84-4f3f-88a5-7b164be6369b	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
81041ed0-45f3-47a4-8fb0-b1f92c4eb27d	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
3f5700c6-fd31-4798-adc0-9233c0fe1a0e	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
c543127b-a293-4766-bacb-a897ed4aef4b	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
1f1c15d7-92ec-40bc-943c-c4ba7b251592	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
89c5a0fe-637b-46d2-96ac-6f97383d1ca5	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
77c64a0c-405c-4450-b1fd-dc27f8918841	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
a9a8c6d1-9018-4dcd-bfff-13c58cd9e29c	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
2083c284-ee1a-4a43-bd8d-da856d954410	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
9d6411c5-cae2-406f-8a30-989ddb7c8f39	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
4a31e185-0e19-4e9e-ba49-02d289b62f32	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
2ed72295-e6a1-441d-83b3-6b78e5500595	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
bd2e41d1-db1c-4545-9d7c-a2c7db5d785b	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
e2ba0584-6b59-42d1-bac8-1ba0e2a3c903	297dfc10-2b90-46ba-a609-4f90eb6e2dee	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
80ff8342-4a7f-4d3f-9404-849025cfb983	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
67d1f2c4-1012-4faa-98eb-a30a2fee0bfa	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
3e08ae02-58c9-4ff9-b703-61463da36803	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
8e354981-62ac-4fbd-92bd-c318390586af	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
24465238-153c-4460-9e53-f2d6eeb02987	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
d8245adb-827b-47ed-b99b-cc1ef45ca026	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
57bb3500-f760-4bdc-964d-6528a055f82b	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
c3fcf02f-1a20-4b25-afda-69fe23adac25	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
a4c8862d-6145-4107-b8db-be9abdb4ce5d	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
bfa8830f-8563-4b16-9c14-838a05fd5cd1	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
399740d3-ad9d-4d7e-9be0-a95e3e89a10c	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
54d004b4-c96a-4271-a2c5-5d9b28fc8882	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
b7930baf-f060-4b98-bf00-79a31654169a	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
c8ad229b-2eaa-4cab-be95-445bd2f81ea6	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
5eb644f3-7a55-4f44-b008-d6678d892f93	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
169d64e7-2827-44af-a497-bb804fc5d896	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
044c365e-a8a1-44f6-a5cc-215bcfbdc3c6	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
57b95531-c989-47dd-9393-cb8fbd16ea60	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
c80cbe4c-6122-4bad-8b93-e205c10830c3	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
08503346-43f9-42f0-a46e-de9a0d4a3752	297dfc10-2b90-46ba-a609-4f90eb6e2dee	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
2e6d9147-7eba-4085-8efa-dd63b491d04f	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
b0e35393-117c-42ad-aea8-787524aaeb8b	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
1ae91091-f6c9-4acf-bb6b-731320e8c546	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
f07d7aa3-e5ad-4043-9f8a-9e0ccef440c5	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
e35b3b30-9757-460a-8c87-8f2e65666d2d	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
8397e4d4-b647-4af0-8edc-815e04a250e9	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
cdd9a0ef-912c-4105-8238-aea721c6f3e6	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
4b551e65-75c2-4318-be06-f793c1557d7d	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
1c612224-53fa-43e7-9aff-073b9d7689f3	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
a9679025-705a-4bc0-8132-6a240edd6df4	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
bbbc614a-a8a9-4722-a2cb-0e9f0d56b259	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
f8dee997-5a83-4ad7-a772-94c41241fb15	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
2fc88aa3-a111-4484-b099-f681185a4d29	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
3b5854a5-eecd-48f1-acca-003167b6643a	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
071d2906-d3ca-465e-8000-8d723fb7fc9b	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
31a51963-c883-447e-848e-3db1199d9850	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
96881179-e6fa-451e-9ff0-d316b7eddd20	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
7cd0190d-701b-469f-823d-253fd74920df	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
7329ff9b-ae56-4e87-809a-ce169b852c8d	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
49c06116-02d3-4a0c-aa47-47c4dbd8e4e5	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
b4c6e607-1677-4354-b7e7-b861d52e400f	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
9cf5c9b4-9335-476d-a694-e6f826ebfc49	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
27415439-8c7a-440e-98ee-48944234d1e1	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
5c06ad7a-2b7b-474a-905b-945c3637ba3f	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
da8b9b59-b839-45b7-a0d0-0f58666154eb	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
2657dbff-159e-486f-a6b7-6243b8376850	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
26333e5a-f912-46a1-8028-9a015bdb964e	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
78898407-1987-4257-bdde-7cea191383a4	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
380c4b08-6b91-402d-82c7-3559213b0f00	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
38a8c87b-75ec-4721-a6c9-eb5c79409b45	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
2d2e12bc-144f-4aea-9449-058dad6e8f0c	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
4b40201d-667a-4b71-a407-45118b65f04c	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
007e86e7-81f3-4104-b730-b8cf2970b4e0	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
c04c7ee3-64b5-41d8-bd08-66dcb9351f70	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
4a0d9767-f0c1-42e0-b177-8d063270bca6	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
32ae36ff-be62-4ce1-8c0a-a566291ebc47	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
1d1d372f-9975-4009-a4bd-a169b17bd419	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
6768c424-380d-4ac0-917e-ca749332546c	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
4c9e6ece-d0a1-4301-9cfb-3f5a6ff7455f	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
a409c3a0-b974-4f1a-83bb-6cf194333c36	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
abc2e0c2-d532-4fbc-b5d5-49c23f73f1fb	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
c3c341f1-ece1-4773-9470-5ba5c67c5bdd	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
bc72b7f1-4ed0-4a28-a526-4017616c67a1	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
f9c774a1-1cfa-49f6-8857-914e72578a57	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
2653ef88-2765-4b0b-86e9-7c8d29db0e99	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
f16ef76c-bdfc-4004-b857-cfb51b87a007	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
359d5d24-9241-4cf8-9461-59f250cad51d	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
3602942b-cade-4198-928c-80943edd9bba	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
14a39c37-720c-4ee5-b2a6-8166a04f1158	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
03152468-624f-4b25-be1a-f4e4e2472175	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
c8f0a363-b411-4e23-889f-759c043609f1	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
6f5464f1-d26d-46a7-a3af-7f9b29cc8590	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
17facb68-c2f3-4d06-b6af-f006d755bca2	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
14111cee-5e2b-40ec-a4d5-91bfadb17072	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
936d8d94-41b8-4ba5-b818-b0054a86df1d	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
d72521b7-1300-4e02-b201-2d98c30cd870	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
0bdd1ef8-4a72-4a85-bcf0-2c44906b0dac	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
6b4bcf79-2e2e-49fc-aded-ffb6114ac78b	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
2dfe1a0f-d414-46b4-9e30-25ecc8b77ee1	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
8415352f-e978-45df-afae-35d028fddbf3	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
a5b33220-5179-4044-93c5-1dcf3244e675	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
5cc891c2-724d-43a4-bd15-ecacf2c04c7f	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
79abc2dd-5ff8-4ff6-8663-4eabefc30ba3	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
5b61b023-7ec9-41b2-b232-342df3ef704e	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
abd7ff4e-9bab-4480-8555-4b0994e50edb	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
e695ce62-d983-4329-b140-095e484af482	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
13721e19-59a1-42b2-9e45-3877359d08d1	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
f6d902eb-4f37-427d-9782-51499ecd05a6	fdb18651-6ff0-4c50-b238-6932cf0e206f	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
ab5d4534-63e9-43c1-bc9c-467b570b172a	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
7a0643a7-bbed-4a82-ba7a-0831c509ddcc	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
4ab7dbf1-90ba-4b4e-b96c-c3f9550eb14b	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
b4ad05bb-9984-43b0-9a59-a851ce3b296c	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
345d10af-0953-434a-b25a-01eb01c7d41b	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
e6bba0b2-3bca-467d-ac11-0ab9d2a6e056	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
ce9cc821-0023-4439-a5d6-f0edafa69923	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
e943940d-9ef4-40d7-9226-c269dc51009c	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
4245b4c8-a5e1-404c-ac0e-1a045f10faea	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
784a4f2d-f67e-43ab-b058-a7bf5723ba0a	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
ac482e4e-6cc2-4fce-a2b4-40c7e93020a7	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
c303c2a0-1801-402b-8468-bf4f7bda66cb	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
6c59167a-66ad-4505-a142-2c10e6b5345f	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
3baa6485-d749-49a2-a773-675f965e72a3	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
5e143f0d-0b2d-41c4-a5ba-998311feb121	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
658288e2-314c-4a12-a9c0-cac5d0a580c6	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
1fe56213-7cf0-449b-97aa-7d92425d9555	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
d1762ea0-2627-4217-8141-46c46245e7ad	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
cdab4d4c-8abc-4f23-93db-bc860242e1fc	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
f931d561-255e-4bcf-878f-b200d0fbde07	fdb18651-6ff0-4c50-b238-6932cf0e206f	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
076a4be6-bc8c-4a86-92e6-339873052773	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
e8185c25-1fac-4892-b1f9-bf50b3da2c6b	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
4a941a9e-95b2-49ac-b781-4a0d99842053	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
588d7a0e-3cb1-473f-9ecf-ebbd5ba5814c	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
a5e3d463-c754-4236-9c40-9a62c76d8731	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
be00f466-bcb8-406c-816c-076d44752463	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
4c5caa37-bf20-4220-b0f9-59dc8faf12a9	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
c7d0b28f-d40a-4b62-8953-61bc0f350b97	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
e32c7cfc-6cc1-4116-8e87-af1c2a4e6df7	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
39b9ee78-04dc-4cb2-a72a-365673b9559e	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
a18950fa-d23b-4849-83b7-9751f9e2a4cb	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
0e48f850-e4f1-4d3f-ac32-ce72fde4690a	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
24ece3ba-770e-41da-b3d8-659e6834dcd4	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
3efa6f43-36b4-4423-bae0-8599c0dfd975	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
3a341829-2365-487b-b0ea-be9da76bd77d	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
84c80e28-abbe-4461-abd1-1761b763f66e	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
7d06dc34-c913-44ec-8543-49664b64210c	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
f8803b73-42fd-47da-a2c6-3411b624de7a	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
73097ae5-b767-424f-9759-a3650fac2cbe	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
0370ddab-e7bd-42f3-855e-e5454113620d	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
cb88db69-fe34-4380-ac69-7100fcf5b5c0	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
6bb386e9-525f-4681-9fea-f2a71766fd78	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
b5fe5b2f-00c5-408f-983b-90f6484cf095	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
2b89d897-638b-415c-9461-5c68b6dc01ef	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
843bc930-2b6b-45d9-89ba-de7c3771cfb7	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
a32d3dee-5661-4d56-8af7-0e0f28147c2d	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
690db7fa-ae24-4db5-b8ec-d1db7f02266e	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
bebe46f1-9e17-493b-98b0-4aa92aa5984f	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
2c8b59d7-85d6-4001-93ac-b3ccb809e54e	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
17b54ab2-1ba4-40a1-9201-1cde74af10f2	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
d25c51d6-cb38-440f-af73-1228a23cc117	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
b560f737-2848-46f0-9033-bf97b063c0a9	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
5095e11b-3786-4d3c-af4b-f4ee026d6883	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
ff648cee-e88e-4163-b9d3-0a3678009792	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
bface19a-6e46-4f82-ae14-690be3c70106	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
fa3c0e6b-1620-45a5-a964-ee68d5e146df	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
1316305b-ecaa-4312-a012-3cc513d87fca	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
93feef3c-571c-4a88-a3ef-85ba7866f6f8	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
5093d3bf-6522-4ad0-aa2b-b3a28b3329a8	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
f0bd6756-874d-493d-b9a5-19cea9531c88	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
93e82763-ed2c-41c3-9407-1c485430c8a2	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
9f985669-b8cd-4d50-8e98-e6f7ac396121	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
b7576cb6-6ffe-4e28-9f6d-00374c8bb1f6	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
44bf3112-8627-4491-af90-949eb1577d6c	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
69b824d5-10fd-4b8d-afe4-d313c46aad3d	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
2c53d2c1-2b72-459a-9acf-ff732feb2c43	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
dab922b1-78fa-451c-804b-134ed96249d0	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
d7b87cea-d157-450a-9eed-97b830d32e5a	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
58c3b624-96ec-4553-a872-5a6e93178253	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
3228efd7-ebdb-4cd8-9f17-fe5a504b6c96	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
3e83a172-54b9-43a3-b1ee-9397b70c476e	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
3bea6993-f5eb-4364-91b5-a47d6e47f666	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
f98444d6-2c56-4128-8fec-c67bf3f835e6	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
a0b9b59c-43d2-49fc-9b2b-29ee03c4e449	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
f0bd5e1f-59a7-4fe7-8d47-7550a996f585	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
25c1f5b0-6a04-4c69-b986-0431abb49264	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
c1ba181b-2d08-485e-930a-56406c0a5dfa	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
c43fe4e6-2f8b-4574-a996-f0fa3f84279c	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
a508e448-d2f3-498f-a1aa-7f806c1f12f7	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
ad00df99-42b5-404a-aaef-925a5e0db777	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
c535d87b-38cc-4cec-bd56-f48439b42090	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
471d6fc4-66ef-4a4d-aed6-9609dc9ea8f5	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
81595b91-d2a0-464e-bd24-bbca80e4a74f	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
041a8504-36ec-4de4-829e-f2aebf4ea1dd	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
4c4faff7-eb3c-472b-a7ec-d634701ebb04	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
e81f50ec-a612-4855-a582-0c5b83d16762	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
51cc9780-13de-499c-9280-9b5e7278abf2	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
5d61e4cf-d7f8-42dd-bf6e-fe18b7bae2dc	7dc05d74-75a0-43ee-8586-98654a60f51a	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
4fccb315-c4ff-44f1-8cdb-87b9ee1583c7	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
fd584ad8-93e6-4934-96fe-ba032571a7a2	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
5fd80a37-dbd1-44be-8519-58877cd30d4d	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
535e5b25-e517-4914-96fb-08f1c87884be	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
b27ad1b8-c0ba-4a1f-96ec-4e743208682f	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
2d4d9a69-0fb2-4211-9ef3-df41500a105a	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
3d746b07-b026-4254-ae60-8f7d56e3acb9	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
69e80495-4aba-40b7-ab83-5aa48578438c	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
c97d2c9f-31e4-432f-bc89-392b4bc41e08	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
f2c03a53-433d-4332-9b53-3ae8d3f5db18	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
930edb6a-ca68-4046-857c-c4190661b300	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
cb7fdb7c-5c56-4167-a2a3-a7eb9c84ba41	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
cb15a373-7059-465d-a95a-038ccde6c68b	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
e82dd978-a8e7-4740-aa3c-4a105f24fb2d	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
324f789c-2739-47ca-9d03-581a982f9916	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
1c50832b-1f25-4b07-80ec-08f7ca5140d5	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
fc727ac8-45b2-4bdb-970c-ab43411d9999	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
44ff9f14-2c53-4974-9e80-ed4d891d81a4	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
4b9b4a57-7063-4d87-98bc-61417a6be438	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
b58a5956-362a-458e-85c8-0ab248ff49cc	7dc05d74-75a0-43ee-8586-98654a60f51a	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
1efeace9-3ec7-4fbb-aebe-dd88d613137b	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
3ec96292-e55c-42cc-b5a9-ec0e72960765	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
ff358c5f-70a3-4d17-9c8e-abf4b38168b8	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
2cc451f1-c4c3-4372-8313-b76264fa932f	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
6108740a-3f6b-4490-89a8-529dc5e29b48	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
6cadba21-7cbd-4e2b-aa44-0ab883dab474	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
b7c314ce-8073-40ac-a408-00007a3295bc	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
689e98b7-3c2c-4e4b-a791-b3eaf452bd48	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
d11e5121-1782-4931-87ae-7231839265f4	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
926e06e7-f0ee-4da7-8b1c-6bdf98a582ec	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
d2a208a7-1cbe-4242-bc55-1562eb20eaca	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
c9c2e663-48ae-4e41-a5b2-4d708e3998b1	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
f5fad51f-f672-4cb1-863a-1925518c7727	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
bd1ab9bf-eb12-4633-8ae2-32bd210f6d56	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
9e75ac9d-16a0-4881-8acb-9680b9358865	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
f3fb966f-1962-4dd0-a652-c0dd9f9d7519	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
383732df-96a6-4a00-86f7-bc62383dd711	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
1b44d220-5770-4cc3-9ea5-d5c44fbb0f11	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
455413d1-5ed9-415b-940d-598ed907d841	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
a11a71dc-f36a-4c89-aa8a-d94dcaa6de8c	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
8a1d7985-4a0c-4b7c-bc8d-cd31c0e8a295	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
6ed8b66a-779a-445d-bcb0-0234e9a3e952	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
94f17ade-5dbc-4d3d-86d9-bbc5ce1b15d8	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
02de6bec-9d12-4353-922e-cfd59c98df69	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
7a6395e1-91f2-4eba-9c3c-e3e68ce1d6e2	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
b02332c8-af80-4e1a-8bc4-a8d11211f6a0	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
f1eb9788-5bc9-4485-8f44-3d22d9993ce7	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
b47c5ea6-a7c7-4eba-98fc-2631c0cf510a	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
668e9615-9522-463c-9eca-0e638c2dedd7	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
8ddc4416-2603-46db-a89a-7625f3cb1db4	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
689e3ca8-3c0c-499b-a84a-fdc5f1444a40	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
dbfb19b7-2fe6-4f40-b2af-bb4a09f6151a	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
60770723-38a8-4bcf-b84d-6fd5adfa5800	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
6fd5a5c6-397e-4f63-9f70-74539d6eaa58	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
4e6ff5f1-ee04-4a1c-b27d-6636c063dc54	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
f6a91972-af20-43a6-8194-155c2a35536f	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
6af9e4a7-54a7-46a5-a694-952ec1cdd8ee	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
c73a321c-fd20-4ee6-9289-5ef5de3dfff0	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
927485a3-a315-4749-afa6-fc3403638bd5	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
604c84b4-0ff0-4cd9-b387-9d7d0954633e	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
c5688d98-a450-40d5-ac4c-7e6bd23c2398	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
561830ba-6521-406f-84ae-6b51449348cc	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
d09d6c53-c94f-45ed-bd41-4453d36a558e	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
df181d56-654c-4083-8e66-f8de351739aa	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
0dabed9c-ca92-46f3-8703-36ea4e6d7a63	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
bc00166a-54bd-449e-ba3c-4a641a0bb201	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
b1e57023-27e7-4365-b8b7-bf923aad6881	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
c6a0c195-1096-4600-86dd-13e4778909c6	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
25298f2f-cf73-4020-9c5e-40573b1fe224	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
ab750fb3-a408-40c9-8fbe-96f40cb9c1e8	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
18da59e3-388e-4489-8fdb-436191330249	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
90d03cb9-344a-4407-a627-ee0d1cbd13cf	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
da1da9f9-ef43-4eba-bdb8-33681f892c3a	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
025d0049-c4e8-404d-a113-9174e9c36cce	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
cfaf192d-f97c-400b-a0a6-d29de50be30f	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
cc3df4d9-4d8b-489a-b6fd-b04c01186eb5	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
205cbf93-a222-4a90-b84b-7f34542b2ff3	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
88d4f0f0-d1e8-4150-8be4-e53055d458e5	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
ad25ff6f-429f-4278-bade-20632ca7fba8	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
621e0adc-9fb8-4cb5-86a6-a61ca8f70eae	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
1640d939-0bfc-4313-a8f0-94b5fbcc9924	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
bf58fdfc-3e18-4538-9076-7cff90b8328b	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
ab2ddf89-04c2-44bb-989e-e8ae25b272cf	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
d8ca0e19-facc-4062-b440-6aaec79ef8b5	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
609293e0-cc91-4f79-8d89-226621905c21	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
1d7ef73c-e350-40a5-80a9-982452525aa0	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
7a3a4d66-daf3-40f1-b888-01823288d75b	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
92f8a789-7ff6-4b88-9e61-0378a7288bdd	c62a867c-fa38-4694-a44e-3af9757b4ae9	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
3c3d21ce-c23d-4ea7-be36-76af2bd4dfc6	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
8a0fe3fb-d0d7-4b08-9920-de00c43e24e9	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
a58463ba-72f5-4680-b305-4cf34650769e	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
6a9c981e-9508-43a9-ae78-7b93148ce2f0	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
15cf42b6-4581-4b2d-9d98-3b86ef33d7df	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
9ce1f9c1-a7a1-4f31-967c-26ae333fa7a6	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
2567132e-1fd2-4e96-85b7-b908677b6bee	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
fecf7bb2-99f6-433f-b2b8-312c5fc6b209	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
1901c533-fb9f-455a-ac62-8dd39e370ad6	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
562ced72-f6df-4972-91fc-368ee6fb4108	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
f30cd172-e68e-4c11-b161-23b206a599fc	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
f024ece1-91e1-4e68-acad-900ecfd07ee3	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
3a09a29a-9b02-4dae-bf1c-1acf4ef8b8e2	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
2405d497-5eb3-4110-9065-ec354904e566	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
2a14d1c5-60b7-4c9d-9e8e-6cc8643b6238	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
0dbb5688-5c99-48c5-bf08-a3b23cc021c0	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
8fa4a6f1-907e-49d0-b767-73c375e5fa73	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
ea380136-5ca2-4a8f-871d-99e46b72f8e5	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
e030eef3-2b0a-4b56-9b10-eb27b8ff2850	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
08fe98be-eb7a-4538-9ab9-4e3442fcdc71	c62a867c-fa38-4694-a44e-3af9757b4ae9	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
4073ad68-944a-4b8c-b2bc-233167342e1c	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
c9f9d608-a18f-4937-9ec5-888af2a730e7	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
8739267d-c950-4ad4-a856-ad3862cd3d38	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
23814306-6634-488f-a43c-b76452b485c0	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
ba1b06a3-27d1-451e-868f-04fea7580067	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
d1067680-f87e-4c5f-b6c4-08d34fe25a6a	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
cfbab6b7-6b20-476b-a415-cfafab5c3af6	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
73c3875e-6612-47ff-8722-ea49a0f59e89	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
44a781e2-c620-4c49-8093-9774167bc6e0	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
a9bb4a92-ba4e-43bd-bc89-9fc69a4feda3	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
d8f0a7bd-84ba-45fa-a426-321c20ac51ae	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
982d6a78-57d7-42f0-ad2c-6407ec1ff766	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
55d47beb-2c2f-4f1a-b363-1aa836f2f61e	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
3e457708-82be-4397-b1f5-0e245111ac2b	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
fc2bb8f1-7aad-4302-a7df-17adb0bd7406	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
b3a3e125-45ce-4e8d-98e4-e14b01557d04	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
c80a8d0d-c58f-4a4a-b63a-2673b7eb2d2e	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
6473d027-d7d7-4f2f-b675-98a6269f4931	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
117a3a3a-9bdc-469e-a6d9-294e7e69a968	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
c7064126-3de4-4866-bf4e-dc6e2da0087a	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
51e8dab9-5355-4196-b5f6-a1897b651fec	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
d7bc7cd5-441f-40b2-86af-749f95e692b6	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
a8b5d8fd-2f4c-4ea7-885b-d0408d03dd22	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
239d94c9-9d59-43a9-b708-8f912b28acf7	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
4ba34692-067b-47cc-8ddc-b21890a83725	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
70a6d468-7214-42b4-b9ae-26be7adbc8e9	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
856a2593-b598-450b-9f92-b3117c0ca661	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
6fd5fbca-45ed-4b6c-b5ea-0e21c9dcb6af	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
2b7181a6-23f6-4d4a-a401-d7c27167ef3d	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
d50dd4df-b395-4b7b-805b-f65ac7cbe43e	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
8de187d3-3f2f-4e8a-8c1e-833c236660af	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
a1768f02-a9bf-4ea4-9b98-76d89e4bd60d	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
7e818055-0219-489c-ae9f-8b726a5120a9	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
b4438198-802a-4cde-99ad-39f8c7aee69c	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
b20ce0dc-dc7b-4219-a38f-e74b4ffd2bc8	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
f634f056-6234-425f-835c-fb02037edf33	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
1c1114c1-7d8f-42b4-8404-40e8d51b4dac	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
0e64f877-04fb-4754-b5c1-111eafd2820d	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
67663901-db64-4972-bd62-eaea7c6289b7	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
b01848ab-048d-4928-a7d3-1942bcb1bd74	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
e49cac05-0c2e-428e-b996-f2210ba21ba7	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
0a5836af-0a00-4c7f-88e5-280c2ad7080c	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
246f33ed-b316-41b6-a828-db87a83772bd	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
6cebe0b5-6d36-4aa2-a024-adc2fa0624b4	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
834d58a7-443f-4254-a9b4-30e535bdc5ea	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
831fc9d8-1414-417a-85e5-1a3b15caed55	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
d3930468-bfc7-485c-83ab-a55fbe79309f	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
8f61b26d-48a5-4008-8b4c-5de03de2c60b	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
998689a0-a259-49bf-a2e9-b8c5b7da8b3c	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
27ef451d-39f0-411a-8d80-84ca840abd4e	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
acf5140c-6e68-400e-9317-94eae667585d	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
f1be5332-1044-4604-9460-5579731a6483	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
ad299697-93d9-4657-a3a5-45e3314304f4	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
b04eaee7-f4a2-43b7-a0fe-dea6f5e3e69f	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
978c9edf-fee4-4530-b85f-72c478b0d121	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
031ef219-06b5-4b61-b9cf-fe5c27db47c8	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
a1b9aa13-4d4c-4c71-815a-765f407ce33b	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
c337880e-1767-4295-a54d-488c98cb75b1	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
b63e69a4-3d80-4a91-bc28-c53ff828bfb2	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
547018b6-4637-468b-96ca-6d28ef7b558e	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
3556a37c-50cc-40ad-a48a-413cdc889c19	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
8d3e6d05-4abd-4712-8f15-2fe99781c1a9	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
6e7abbd4-68f9-4c86-8b91-669d5f843540	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
4cc6e632-8035-42ab-8b01-f0c4708e6da1	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
deb00f55-b59e-4460-a16b-52da2b661431	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
4e37e528-2ecd-4e0f-9f65-a0ad14587679	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
4931a156-95c8-485f-8f1e-6a704507a1ba	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
ef2fbd3d-9e96-4ccd-b53d-76b4c5e99e97	b966bff4-2b35-44dc-a8d9-2952942045b2	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
eec552c0-c052-46c9-9aa2-acc73404e3e4	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
670861bd-bd77-4351-968d-945f2f9c6029	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
3ce9d885-07d6-4b6a-a1af-21496fdca97e	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
e18134c2-133f-4b9d-841d-17573b347cb3	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
81d2f6ad-f3a6-442c-a71d-cc6719476837	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
0850ae2b-9356-4213-b6bf-ab0c1bafeee3	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
8998396f-2621-4b1a-9632-a95e4794af18	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
b5244063-b1ff-46b8-b1fb-ddce1b8f812a	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
ff44a3b6-5ac1-4a8c-84c1-4c8c628ced76	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
d416eb5c-abce-4dba-9951-b49ffbc81a72	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
b9577497-0328-49f6-8cdf-2e4455470b98	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
caf07d50-fc93-4543-9015-31746dd3b24b	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
dc9277c5-33aa-4be1-aff0-18abad27f134	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
e25ca986-6044-4924-92e1-84ac1d2eaa01	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
b75149f4-025c-40f8-b2b6-719f58cb8f8f	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
d8afa367-bb4a-4091-8896-7276fd884a6b	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
b351add6-108c-4610-a47a-5bce3ba8c9be	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
7cb65902-5da8-4bb1-adf1-2acd332147cb	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
07ecb65c-e122-4464-a68d-5cc8308d9b81	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
98b054ed-3f87-4fa6-9bfc-bc0072275f42	b966bff4-2b35-44dc-a8d9-2952942045b2	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
8a949e04-d163-492f-acc8-c2339123c1c3	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
c8a3a711-ffa3-403d-8f8b-6596323fb489	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
97ce7075-b785-4cdb-ab3a-773c125fa649	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
fd90857e-b034-4fd3-ab5f-405b3391e41c	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
bde83fb3-8edc-4c59-8f3a-9640fde1a390	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
8a45d998-d809-41c0-8b2a-1e65a7278c92	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
3a883d93-31c9-4da1-870f-1c1b338da736	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
d2bbb9fa-8156-4c3b-adf3-2b06a894f7b5	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
8c78b01c-c5a0-446e-b4f2-862faa7bbb54	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
4050ccac-b0b5-4780-adbd-bd39ea38be46	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
73c5d5f8-ed4c-42bf-b89d-f0644d17a90b	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
8ae3e90d-aa3c-47ba-954f-321a0b452a41	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
2f62a812-89eb-495d-b56d-854de6408697	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
f1a8c3bd-d997-4ea8-a4d5-41497ea26416	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
04df143b-763e-4d92-ad05-bacd8f9bb6d0	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
e8bc2a46-b463-40f1-b157-b6f1ec84f874	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
8a58f1e9-e07a-4c70-a2a8-fac49ab49a17	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
aaae82b9-bf4c-49ea-a63f-18b5f567f316	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
b9c74e86-8b84-4398-9069-e837daf7f2b2	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
4256e0e2-a7e5-48bc-b533-9a8122c096d7	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
16df6549-9250-4cfd-8688-c62090439677	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
40d2471c-40c3-4c46-b521-5d9134ed232f	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
ca9adb78-ebc1-4618-8fd9-091ee6b4ce24	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
1d6a5326-1834-4d1e-bad5-4f656102b8f2	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
d12c61a1-2889-490a-9a75-b9ea03113d19	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
54dedf99-21f4-4004-8c28-9f81ae2d0afe	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
93aa9b8b-0a23-40cc-85cb-fb4edf378e88	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
5c664f7c-9d36-4f9e-a710-49136e82d74a	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
63a3cba4-b292-4187-9662-7638d2c089c3	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
56d51848-4afa-4e35-af00-6af8f6de82ac	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
e55df78a-6c80-4ce6-9bd4-4af4df70b53f	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
9799b41d-5e3a-431d-8aa7-ff28bd0b3560	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
3985ed7b-2c17-46ee-8e9b-565c9727ce61	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
0e04e8db-2d4c-42a3-a47d-2e05a9c6a509	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
eae5650f-57f4-42e8-835d-f2f836e0d7fb	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
30773dfc-a431-42a4-b794-b7662a4a558a	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
97bdd1c0-0c77-45b1-9056-d1f4b0d11644	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
a10f9d60-3076-4938-802e-23f3f94834a2	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
be46b96c-16e2-458b-aaf8-f867a4be235f	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
fed914d6-5d40-4193-beb6-00e846067e4c	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
69d210eb-ab28-476a-ad8a-d87484addadd	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
bd0a1b61-51b4-499c-9e9a-1d7fef11ca87	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
0cef5c26-b2b8-4b68-8008-5a168e3adb2e	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
2a2af6fb-5da3-4d33-b60c-89773b56f50e	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
5a7816b5-d434-4622-9cb6-1f1b10c56e01	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
aae6ed3c-1e92-4f8c-bbde-becdb32a530b	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
0c197666-d9d6-4a06-9dc6-d0533df09e7a	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
e30a5f7c-145a-4f72-895f-f252d29f5d5d	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
05e28652-e61b-48d6-ab6f-9a4d91347ef7	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
67c4eb6b-08f1-4b0f-8cbd-004dfe73ee6a	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
19f13783-b537-4f97-87b8-3356a347bde1	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
6701f9c5-bdad-441e-bae6-65b695f84a6f	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
ff314fe1-09b5-4d89-8d91-f13eef242527	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
5f93c1fe-ef87-4ed5-a346-7b247fa107b6	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
fc8f3cd8-55ba-4696-aa64-a300e95190bf	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
b8d75cec-3040-4360-9ad5-c2c2a6c4a0c5	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
7b1fe736-0b6a-4e59-86c1-8267b5f895e6	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
e3b38d1c-66cf-4c1a-b2eb-53cea1beaeb8	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
a4682d05-d4ce-42d8-ad3b-88d23d17cd18	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
52d1a4d6-e40d-4782-ae00-cf046719a12d	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
1c20b6ac-15aa-4330-8cee-8881d97f940a	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
17a464b5-d2dc-4b57-b1a1-3af5fa7fd558	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
5bc7bc14-dd1f-457c-9091-e6968d7de609	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
16d4a75a-d069-4b68-a556-af0e15e5e20e	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
59abcf90-424f-4c7d-8e3f-f8b9f9c204fe	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
28a57f55-70f0-4d5e-bf0f-b2288a62795a	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
ab463219-c866-4707-8a0d-17083a2c536d	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
daa1f626-a7d9-4a65-95aa-91942d5bb04c	80863d7d-473f-486c-b513-6eeb60183540	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
832c28dd-13b8-4d16-96f5-5ea60f6bc5a2	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
25dddaab-bd01-4472-809a-3c6eb78c0113	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
24d32567-5ddf-409f-bf80-b56feeba3d9f	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
5d4b1545-fd15-48e2-b801-eea54a091776	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
3628172b-cab7-4109-80af-e6f12bef033f	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
06043a73-58a4-4ad2-95d1-ce9c7b8e5364	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
c09776c6-a447-49bc-a454-9133dc1cea20	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
01361d1f-e782-455f-8243-33007968a2f2	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
660c2ca6-bd2d-47f0-ae83-eb365e356bc1	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
4db643e9-2b37-4294-883a-e09aad8969a8	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
eed4ede0-6368-4772-ae3b-7e3dc05000ec	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
e423300d-0d2b-4ba3-8292-71a3387d83fe	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
7590e842-a628-4ed9-8afe-f9a4dd3e2a88	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
98d6033f-7182-4d90-9d5f-d5f7fb32e3c0	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
c6fa658c-8b7f-4ecd-a90c-fe8ccb0ec344	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
24cd14e1-b733-4715-b689-35e6157ffe10	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
32b29444-e9ac-4226-938c-73ddf982be2a	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
bcfc68ba-fa9e-4e49-bc61-ec6a22264912	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
08b63ff2-69b6-40a4-825b-e7289c295453	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
b1d4d76a-31c7-4ad0-9936-10d2d0e6d7fa	80863d7d-473f-486c-b513-6eeb60183540	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
4e0bb7d2-1c9d-4019-9bf1-625ca961915a	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
60124955-5f37-49c4-b259-f0f277851c6d	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
2c1f6359-4f02-4a61-a1b6-d01f32baa1af	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
4c4d5cfb-36de-48ef-a45a-6eb77838b3af	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
70d47267-884d-4468-bb65-8aa2ca3d7418	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
87553a39-c9ee-4400-810e-9c5d171fb616	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
a39641f4-e87b-4c99-8473-2006f2b45692	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
22a3ca26-ffd2-4a74-93eb-47c5ba032572	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
ed630de5-043c-4f58-b2d9-1f19f4a763cd	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
9c810e66-89ed-4d4c-8b3f-06697493a0f3	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
a4482c9e-ad7c-4a3c-9120-c9f431feee30	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
bbc07a97-c3d1-46c4-a646-c1b96ece2280	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
7a08561e-cebf-4b96-ac38-6079dad6571a	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
9344d9f5-1a34-4c79-8825-4f46789cf09e	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
1a704131-b383-42d9-9100-86cd719c71c1	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
62c1fe01-d7c5-48ec-a396-3760569f437d	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
a8d40d2e-77c4-4e20-aa6f-54a690e717ae	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
65dd2140-9884-49b5-b9c1-7b015efeb9e4	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
d669a62b-5d73-48ec-9c09-5c541ab77ed8	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
543ad7c0-6191-44b1-82e4-5c1cc5a0b6eb	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
1225c1f1-907b-487e-bcc4-924305eb0410	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
f4f0a62b-a40c-4045-893f-124a4ad9ba63	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
6d9465d8-613d-418c-83f2-90ba15bf1d08	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
4efc1aad-46c8-47a9-85fa-f820a9da936e	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
eccc8294-9b5f-43e0-b464-cc64686c2543	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
663675b2-656f-4f11-944b-e05c1deb141a	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
9f1c8381-ab8f-48fc-990b-b6fb0f26b634	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
e127c95c-3431-4d8b-aa1d-dce5c7990f7e	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
2ccb1e2d-7d0a-4785-ae4a-cc8787a2a38d	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
54a78591-e6ff-4a77-8621-095a58181e84	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
aa258982-da9d-40e2-a1bb-ab07a734cb56	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
deec255f-d5e1-42b7-bd05-2312f701d6ff	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
28c31950-046f-4210-9ba1-bcb445af4cc9	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
20e8224f-1757-4cd0-93cd-9c4e7c14b3fe	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
2d5e9167-5faf-4fb8-a938-15d6fd304830	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
bede6393-0a91-4d91-ba45-7bde4f81b422	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
338d3b89-8915-43fc-a539-5873712ff629	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
876cd5d3-6f8c-4f98-ba3e-ac46ee330070	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
7e919a2c-5088-4d9f-b565-e1c7631f0098	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
e4d33d20-14e0-40ea-9d18-dad6f84762cf	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
bc8e9132-9a5e-4207-8572-b260f1bb414b	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
a6f39c71-91d3-48bf-8fbd-c7a7c2672db6	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
5be0c485-da13-413d-97ba-1d1f9bd195d0	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
cbcd31f2-d1f0-4179-a673-fd3f1c7edef4	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
0ff171e4-4f56-437b-b4b0-4549480d9cd5	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
8efbb9cc-f0ea-4b9a-8aa8-0f63bcb20348	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
68dad429-46d5-44a4-bcfe-e23d66684090	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
34e73622-8e49-4e24-a09b-1826ef50cf8a	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
02b41507-dbce-4ea1-beee-d3ab17452778	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
e417cd24-dfdc-4285-ad7e-4053e6691e8f	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
ef3b419a-5a8e-4ba4-ae58-c5f93050f41f	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
e0cfeac4-6ee6-45f6-a7a8-fff74cce9797	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
03bf13a2-eae3-44f9-9516-a35fe562a8f2	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
3b096b07-b260-48fb-a0dd-217b63c8ccbe	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
0218495e-8f48-432c-93d5-6f07cf540ad0	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
2f69698d-61c7-47ea-9c1c-68c4f2a5e897	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
cf20c579-e7f6-4c4a-bfbf-3c85aacfbead	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
bc8460c8-e08c-4633-a7f9-a48aff6ca39e	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
be6b1ddb-83ec-4ab8-acb4-aef0564c8421	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
efcb9f5f-ad87-4464-b44e-6e0889c17993	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
9800569a-e0a1-4104-b25c-5b2dbbec0b01	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
51f0ca47-cd03-4cc3-b9eb-a1d800ee4dec	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
c550c17b-60a9-46af-9ac5-78d070e39157	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
a4a39f4b-bb3a-4004-9151-2d300c80a9af	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
d9cf7b9f-0136-40d6-b7dd-3b8ead1bb138	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
e19287b1-a372-4e17-a735-518145717f78	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
248c40a7-720e-4024-9893-b2b94ce833c0	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
18fe62f3-fa99-4511-be22-4f4f6ce49cef	ede64228-ecaa-49c0-afe4-25aac20d18e7	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
89c6b6dd-6956-4da5-a147-7b18fe854600	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
64614354-e0b5-450b-a87f-697f30a1ac98	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
1b5fedcd-a8e0-4cef-8262-9914e5f9bc29	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
f6e8f759-823c-41d0-9300-df622ba49fbd	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
c38a4c2f-b580-4413-af8f-2430c17bc39f	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
323eab1d-9a40-48cd-87da-079e565608ba	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
5915236f-82ae-418f-aaa3-4a7a7f0e14e6	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
d9b4a3bb-ce66-4d4d-8827-fd1fa31ac920	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
48753951-515c-4a4e-b742-2fa2e824495c	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
bfb1066a-7122-445e-bae7-dea62c5b18c3	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
25739a0c-132d-4437-ba59-538de9479f7a	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
dc384227-e31f-4ff2-8440-633c112a900a	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
47c0e217-f563-4575-bcb8-dcffb6d092e7	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
7959e77a-ffbd-486b-abf4-3219b3fb281e	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
8f7f8ce3-1f99-4f6c-be3a-4a7960c3969b	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
724b3c80-1e84-4204-a2da-f7d140073767	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
fde89822-ee25-4b69-aafc-18bd161a55fb	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
138ac55a-7d2c-49b8-8433-0ac680049a54	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
247e918c-dd5d-4fc8-a29f-337bc505fbc4	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
e0c9cb0d-785e-4cf3-a400-3f9e924ccecc	ede64228-ecaa-49c0-afe4-25aac20d18e7	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
92991940-9e70-4ebb-aa8d-6317b6018b10	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
82887b80-d839-4cc3-9032-08fdab821959	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
e3e9f797-c37d-4c34-a128-d569e407b13b	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
81f0e3f0-f602-4f4a-af39-5bbe82a2f2c6	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
162e86f3-bb41-4041-970a-634e4e0ee84f	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
0e4227de-c8ec-4a3f-9973-9a684652e2d1	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
4675fbb0-0dd6-4526-b6ad-ddb6f2cc07ff	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
5c30f49b-b12b-4f4a-b8ef-85200e79d857	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
77c819e2-be2b-4201-95d9-2ec190408835	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
db62ffc5-d2af-44ec-b202-868ea200f16f	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
983743cf-5e74-4465-a101-950846c46d3d	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
a79e2a08-c719-48e6-af12-dffb09e8ad38	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
b5b795d1-92f1-4bf2-be84-77dce7e5c85e	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
69af0975-e475-4a68-b6ed-35f108b6f718	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
5cff1d41-ba19-40ec-afdf-34e28f7af2c5	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
06936816-b9c0-4bb2-a0bf-828e203bcedb	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
6f4f8b06-723c-41ba-bfa2-fae1630ada5f	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
12bb8f8d-e7d0-466b-b51c-4257c20b7bb2	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
fe55dbaf-2e4f-4926-ac7b-48c5a80858f4	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
edd5f8d4-632e-46a0-b33b-3b255c6d9b4e	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
739fa69c-42b3-4678-a8dd-e1d393e84df5	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
70ae3ae2-0f06-4a09-bd90-9507770ce337	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
e6718f60-1d69-477f-b542-a847de70aab9	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
f07fb969-af2d-4f83-9e33-ae5e06716ff9	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
06f7a660-7057-4a5b-9003-381f9d0c885d	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
8f29fcb0-27ce-4ef3-938a-20980203e4f6	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
ceccd510-54b5-474b-815e-2bf0735e0c76	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
40ad428f-1ff1-4c27-a27c-936b400b4b47	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
5f3fb89f-e0c1-4b14-9dd9-1708b24e4b5b	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
1cde2251-3938-4ea4-8e89-9e41ebe2e691	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
d026a2a2-7026-4cb6-9abc-00ef80e9737a	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
6db3039f-2dba-4354-afa4-7f76762fdcee	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
33198ed4-9582-4754-ac06-be42ad84e09d	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
3478a48b-b172-4b42-92a2-a4eb70cc3fbd	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
7bcb38a2-ae4d-48bd-bf61-f6cd6df4a81b	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
9929da54-bfc3-4cd1-bfae-cb32fc0c5e79	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
5133c5b2-ad4a-484a-be93-fb4adfa63a18	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
f3b1c6a2-7953-4cf4-ba10-da25903d47f1	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
d05eb8b0-f640-4f2a-8b54-47ae94e9ecf7	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
9d3be40e-2400-4e74-a915-8948aa31afa3	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
f8d63585-1cb1-4cac-ac87-440aabf97649	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
1eee0945-7c6b-4577-95b1-da49b4100e55	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
348b0ead-7309-4aa9-90be-d987f27abf6d	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
a2e07699-7a02-4fe7-83a3-d66210a23c6f	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
85cb8c17-ffd6-408f-aceb-fce6b48b986f	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
de1e864e-9a04-46c2-b101-60e44bb9211f	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
140d6e9e-059d-4f35-a355-cbaab87843bc	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
a4216fa6-de2f-4d51-b30c-abf51c4b152d	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
a9948abc-73f7-4c9e-a623-fb0cc77afa01	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
9e8172e1-524c-4023-b6b5-60de78a96ab8	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
95fc5583-c1f2-4106-9e1c-bb4f4a94d892	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
319329ee-e0f6-4023-ba95-cf5834665e5d	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
ca2edb91-0ca1-48c9-b084-3b82e597d0ee	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
6995fb38-28d8-4944-8b51-66e461557234	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
73903034-dae1-4f19-88c8-9a7f96451e2f	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
e32ab3b9-77b9-449e-8214-493f84b1c49f	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
45374b06-fe78-4e7f-8804-32f0cbc5d3a5	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
b113afa4-4d81-4497-a9ce-c86176c59d7c	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
4cf1107e-3323-4148-bbc3-f0bcb378a0b9	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
49b2ddaa-af42-41a6-b7bf-dff9b565d8da	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
b453c58c-e98d-4fd9-b650-db2f6165907f	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
fd66bb6e-bf91-418d-85ac-f67d7a88887c	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
8a33ace1-57e5-41a0-9220-2cc8bca03f46	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
20c7f325-1832-41c5-9449-50aa0fed955d	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
7e5278d1-5863-41df-aa77-486599c759b7	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
e031d982-1642-4123-888c-6ec78870fc08	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
fcf40b66-4c22-4ead-a003-b46643d2eb2a	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
cbfa9f6d-ec09-4f8f-bbf7-6cd1cda54140	0a247341-7752-4cc1-9d81-a27e482a6659	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
60742a1c-f19b-4131-b1d1-58f31af20321	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
f5955c3a-b933-48d6-99a3-0238d1dd59cf	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
0b04385e-1986-40ff-996b-25673766c2f9	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
8dc67240-b13b-4f4e-b133-fe8bc8f42543	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
d835ee05-2f66-497e-b425-1a72a44a7a93	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
1daee07e-1f6b-45ab-af6f-14da60fb9c9f	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
0362bba1-094a-42ec-9ea6-a10cc0e46a3d	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
8237c011-677d-46f5-bef8-5a25e05fb10b	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
0794a8d9-a67d-4de4-8cee-785c08087fbc	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
3bedf195-529c-4e2a-90f6-d8e1a0ea1fcc	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
c9518327-3c85-44ff-b1c3-afe35e9bdfd2	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
1c2a2309-7613-4389-aa51-a359dfe03eb0	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
45b002d8-3608-4f57-91f5-8f23cfb235c5	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
2d7ecb3f-75f7-4901-8e54-19e9dd14143c	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
760c275e-429d-4930-bb98-2cd3f6f96dcb	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
c8c10f76-5b7b-4e6c-8631-bfab65229fff	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
e65899d8-2826-4113-b721-b68b4a20831c	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
d09dd21b-2728-403a-b683-082469815e30	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
fcff425e-afea-40b5-8a2b-db022d4362e5	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
4bc3bda1-5933-4498-af6f-92efc50cc8ef	0a247341-7752-4cc1-9d81-a27e482a6659	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
375ad744-d5ab-4106-874c-87fbbeaad1ff	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
b9b1fe41-9c39-48e7-9767-ba323ca1139c	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
175706fb-acca-4d6a-bd78-85d6529f6e12	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
bb883e07-003c-48b8-a932-5dbc4e4f08f0	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
a303450d-f76f-4a87-878b-63b582730b07	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
03bc1570-f243-48f6-9174-1ffc33c1eb97	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
72146256-954f-450c-91a5-20048fb9099b	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
a1caab08-f500-48d6-931f-c7dce8819b5f	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
7fb43b9c-b2a3-4e20-bae2-cdfa994c409d	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
3e05882f-b025-4564-a212-a683addd1985	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
70a078b5-5360-4c0a-88d1-810d94e0ecd7	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
6e89538e-38a7-4c13-a258-714dcff91a26	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
746d425f-7f53-4a3f-885b-a93e7923df03	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
4b5a9b6e-aa4a-496e-ac82-160034e776b4	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
487e9a48-6b63-420e-8a3a-1e6f794ea89d	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
a3da0144-3740-4f0d-afe4-5d4c0a7bee0b	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
8c6dda18-43b8-4d22-a12c-11c3a41208ae	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
f7458a62-b698-4b70-9fc7-a127dcc38e1c	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
05fa22e4-6ece-4029-b181-43649e6527d2	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
fd3670fb-2ffd-4015-ae49-e80d96033a7f	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
7afbc672-a1dd-4580-b47a-36a9d4acee35	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
d71dc984-a6c0-43a8-a80a-6f5561eebc16	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
781796de-5d73-429e-aaee-8e7bba39f43d	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
6b7bb75b-6cad-4cb2-9e8a-88896ec4d1ea	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
c342ff4a-ef84-47f5-9d17-04a52f83ceaf	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
8b2a4111-13f8-430c-832b-a6d16a25ca94	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
221f49ac-3cf2-4480-971a-3bb8529dbe2b	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
c5cd5601-0da3-48c3-813a-b481b395ae56	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
0212e051-de68-4517-87f7-9ee36cb46dc5	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
5f5cd920-c0d9-44ab-bbd5-5e38a21078ba	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
b459185b-e5d1-4804-b0a8-a49b3fb0c009	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
7472d79a-95bc-438f-a687-80d908f19ce6	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
af698d5b-d5eb-4510-a8bb-63ed3142ea2b	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
bad5fdde-775f-4f76-b9fe-715aaa9c975a	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
2318c459-a5d4-45ac-a7a2-bbbbf400090f	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
da574b34-f45e-49f4-937c-2f9a85da5cf9	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
eb63ad91-bb42-4468-b67e-5955b975fdc5	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
e4b2399a-0f73-459c-b4af-1fc0f8855575	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
b879ffb2-c227-4cfd-b267-d077063cabbd	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
53cadc15-b2da-4a7f-a750-4d838c55dbba	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
69367573-e91e-4bcd-a188-b810a28485b5	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
c9375b72-756f-4e4f-8d2f-6c80653e25f6	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
83639e8b-11f7-43a7-9f08-cd34f5d33dc3	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
200b10bb-da75-442b-86b3-e111898d801a	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
375a3cab-bf38-4a3e-8fab-af3b6ae90eed	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
7a8be082-7a8c-4e40-962f-4b1b7fc6628f	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
ce2c4c26-9195-436e-a853-a719ca8ba388	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
5b96d7dc-d4ef-41c7-b58e-71cf796747d1	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
2c15dbd8-0377-4bcb-a595-c9211e5a3fc6	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
076e2876-f32e-483d-92b4-ec2933bd9f98	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
3a5e26cb-da70-4267-b830-c171c1d8dee4	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
668fe8b6-e875-40e0-a7f4-4c87d0e4801f	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
5a0b0969-d71f-4403-8e4d-bf32191fea39	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
19b46b9c-34cd-49fa-9089-b2f6373d738a	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
3b16128b-c34d-44c3-aa09-26daf8dfeb51	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
1c46f97e-4a1a-46fe-a271-14c64a777154	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
76d01532-8313-4f7f-b3a9-0ece1a093c8d	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
23a34dfb-390a-4659-89fd-0cf913425ae0	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
5098bcf4-05fb-45c8-8ab1-e8d43510746e	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
63911c29-e43a-4527-a34d-5b055f97d4ad	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
766731b4-28d5-4100-ad90-e6dfcdd3b09c	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
9435b10a-26bf-42dd-a2ee-025fa719638f	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
4f41903b-4a7f-44c5-9ae2-c8172a2fd360	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
6c597b98-7449-47b6-8831-080b0da43d6e	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
cdac7787-c4ed-4bad-a467-ad52f254944b	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
374f7e6e-b742-4f80-9ac3-0c05203c61ae	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
27119d43-99c2-4442-9761-3cbd38c9495e	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
85fb6c1e-75fb-4027-86b3-83732246c333	bc141a47-14b0-4d1e-8418-4f486b0d8576	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
3ed8d608-6be0-4e78-bc62-cb7c187c0dc5	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
0138e034-ad76-4f3b-954c-a0fc4b6c2060	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
37635e46-8b3e-4f45-93ae-0a3bd2555771	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
a4be1ec9-a8f8-443e-97cb-89575ed32e5f	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
c2525b9c-eb3d-4adf-8308-85e678fefb4a	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
e360582e-0440-422e-8cb3-7fffc4fc9cca	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
9db0c41d-00be-4346-8545-95bc43ccab19	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
70de9469-a531-4851-998a-237e97f249cc	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
b7664ce5-2722-4009-b7dc-ef29c185cfdd	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
543ccfd1-fd83-4bee-9081-78bd03411fe1	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
d5b5f261-7ccd-43d1-aa4f-de73b300796c	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
9557f938-e60d-4764-949c-3ce5d366a619	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
ab68a576-163f-48b6-97e4-de81c50fe0a2	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
8657c471-fce7-4c13-964b-4a7752acf22a	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
fa98a7d4-1316-4bf6-8c3b-915a1e4988e3	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
47cb0eeb-36d5-4495-9ad5-59a2a9e29aad	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
4d49e637-2ace-464b-aaa6-bbba3614e71f	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
5e5a20da-d1db-422c-af90-6fa236cdfbcb	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
3fec9c9a-e8ec-4219-acca-e5a98e76cfa3	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
ff3202e4-de2c-4069-8a6a-d14f342ee5e8	bc141a47-14b0-4d1e-8418-4f486b0d8576	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
790b9718-3efe-4f4b-a467-f19a99c7241e	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
cee24a53-1ffb-4999-8e45-f26774796ddd	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
8f31135c-35c9-49c0-a235-0f12451f5de7	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
966cab76-a955-4a39-9d1d-655252986966	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
453d8a1c-eee3-472e-8914-755060bc16e4	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
67f311b0-08d7-4202-ade3-f763f8f4574e	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
83e56d96-b29b-45a9-8b98-3915d46c926a	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
abe987fc-484b-4ee6-9065-91f4e99f36c3	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
b71d8a06-6427-4c85-94e9-c59feb30e248	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
2ee05d2e-b41c-44da-962f-4b28de733671	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
6c9962ee-b4f2-4d38-8364-f1b13ebf1456	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
3c786ee7-e3e4-49cb-ac53-2e5deab6e699	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
8ce4f957-bbaf-4905-ac93-64f99b162289	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
02b2d515-0c15-4a59-86d2-f7eb3acc3ca5	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
c5a31552-87e9-47a1-a400-718375f610b4	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
1703686c-db0b-4669-93e8-2958506427d4	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
59971b4d-11c6-47f7-bea2-84f02108d436	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
19e8a090-959c-4d57-8775-3ab1a51ce905	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
16ebaf6c-a3f7-4217-aca1-46e94c5d4e1c	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
b010ce40-cfcc-47c8-bdc7-490179807252	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
9a1daabc-d4cf-40d0-a9bc-2bfd163c05ba	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
b49495e2-9178-4704-a3e3-f7654e24b80a	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
7c514c15-f10a-45d9-8e89-d463f590297e	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
14d85033-1425-4e40-b8e2-3e3ff89ce139	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
61d22eed-af98-4c7a-b3aa-994aa927babc	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
3485dce1-7dde-4df7-a2e2-1bf615ca274d	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
95bfd5bf-35c3-4ffb-a9d8-01de92267d95	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
3eea0743-5d66-440f-8c33-0615b85e2b90	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
53216b95-cb92-47c4-8352-cc9c42edeb26	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
ccc781a4-531b-402f-97af-9f05b63dc757	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
e169bd91-6891-482f-8629-50ebc78971f1	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
641ec377-b70a-41f3-bb6c-56f7e22871cf	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
a963e2f0-93a4-4adc-9544-eed4b8f23b71	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
f1e457a9-5952-4ebc-b563-cc82ee219554	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
4f0f2e06-bbe6-489d-a1f2-3cd8e6738144	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
9c371841-65eb-4143-b238-a110fd3264f4	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
e185abbf-a08b-443e-a7ee-443546a4c2c5	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
32aee80d-a8d6-4758-8f1a-3d0e8611a73d	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
244aa4fe-f58b-40eb-9b22-5d361825d851	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
8ad146b7-438d-4ed6-964e-ec48ce1ab752	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
10913826-ac0b-44fa-9855-6c4ac21265b7	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
92911f1a-4db9-4c4b-bed4-895e29413b6f	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
b4907d13-e3b4-42e3-9f88-393ccad8c316	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
d43cd6ed-dd0e-42ac-97d2-23cb121a39b1	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
2e817014-54fe-4c12-876c-15ad51fefa5e	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
4669dc9a-90e2-4df0-b3e8-a7e11629a2c6	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
80c6cada-2504-4fe2-b811-e9258185fcbb	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
bea95800-ce36-416e-bdcb-a1850c08bc3c	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
3f437bef-ac6d-401f-ad68-87383fadaf9b	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
5d6f4172-e86a-4c99-8beb-da757f9d1a78	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
beec4e5e-b12c-4100-846a-4421ae57ab95	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
3011dc0c-7184-4ce4-a75c-33cffb896a51	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
4c8d480a-6cd5-4fd0-94f8-a46f487cc261	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
196c83bf-19a9-4407-bbc0-470861305577	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
d64e2084-5469-4f05-bb98-6fd4e996e572	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
89fb3075-c697-46af-b097-61cbaf78b022	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
8ade3ae1-8478-435c-8926-8b69d11bf97a	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
017e5879-4191-4540-9317-50e817d2ae8d	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
12ded6f3-deb9-4eff-bb81-bca452bb02a0	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
1c5a1ba6-27e1-4edb-98ec-27c474a5af9e	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
00ac38aa-ecd4-4f97-8002-8bd66ba26c37	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
a7ce16d5-1143-4850-ad33-f1589055bc81	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
0e577278-a633-42d6-816e-017a39cc3e0a	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
bc16143a-9206-415a-85bd-b37f6b263086	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
0d585ea8-6fc8-41ec-9761-2b893e7cc19b	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
0c95d66e-2a36-4602-8a9e-9a57fcae3673	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
6c9f3264-ffdc-4457-b65f-741943548467	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
d10a3654-c37a-4ee5-8c14-4bd1cf056586	ad0f5daf-710c-4589-b380-28a8e61beb02	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
f9fb9f6c-ecda-43b7-b342-4922f2bc8838	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
c562674f-2297-4e28-88e6-0869178e7369	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
31f822ed-eba3-44d4-95e1-9ab51e9561d5	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
ce8ded9c-a9a1-4489-891d-7a2a6e5a70d4	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
20578b59-4d6f-4ecf-88f7-1a7eddf6e859	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
8f7bc685-0c71-430d-8103-b67057aaf093	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
bd7abd26-26b9-483e-8f38-938213696bd5	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
4ca990fb-2329-45de-ae6e-86c51dac0674	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
1d4d8c96-8fc3-49e6-a88f-1fc03db7d1a9	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
16259bdb-9c9f-4757-81d6-fdb4c88b36a0	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
849fa5cc-6459-4ff2-9522-a3f315407365	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
d230f385-79c6-41e9-99fc-bcb46d7f05c4	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
9087a5ce-8753-4557-ab77-095d27c26f09	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
0a039012-4ff1-4e1f-ba2b-c04324f379e9	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
f4cee9b4-7b71-4360-892b-620e9b360edc	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
85d4c995-1e35-463c-bf4b-b49897b9a070	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
6af2a190-3ffb-425a-81d2-4fe27d21988a	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
5b72be86-bb3e-49db-a584-5a5aa8c2bec7	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
98a831de-8fa4-4e76-8a51-12e49f8a764f	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
6c7452b1-35b3-4767-98d8-c9d7d68a98f1	ad0f5daf-710c-4589-b380-28a8e61beb02	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
1e0db077-e9ac-4884-908e-06dc7ff58b9f	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
6b8e18af-2d49-4b64-9863-3bceb9c789dc	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
ffdf0358-6833-4935-9b11-509f9beff8b3	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
3e302c72-32be-4b9f-943c-24d7e0858f7f	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
dca0c8fc-f02f-41ce-8946-4abdbb2c7d13	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
5772b38c-2f27-4b75-bda6-e2f6c5e4fedd	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
b9a16ebd-2a55-4394-bf92-ee599a656e16	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
13e82f7a-7362-468c-85b6-bba78bf6c2d3	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
e36bf817-4fb3-4abc-8345-18a53e6d40c2	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
ae33f4af-edc1-4980-bb78-510785503b80	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
64a0e7fe-8af0-4b22-8cb6-ddac87c1b768	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
3c5674a8-a845-44a9-87db-6760b3ceb656	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
8107c209-6378-4ddc-85ed-41cc6a0ac19d	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
7961bde6-1155-43eb-8c11-e7ff318ffe82	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
ae7c5314-079b-43de-a249-fe4969f5d50d	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
64c78fcd-0d51-4417-8655-31452fbf750c	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
398fe59f-89a2-4c14-a13d-47c588aaba4a	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
fd585de3-5958-4225-843e-67991ab7a211	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
13ee113b-0794-4674-925f-106e2f9988d2	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
346685a1-fa07-409d-afb4-90abacab7196	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
d5474634-e02e-40a4-81e7-4db8e40588f2	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
d2ea2f39-8da2-46f5-a294-a10b342d758f	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
e740c4c3-7f21-4985-afa2-1b8701f91e3e	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
9717473b-9804-4e46-99a7-b6e4c662dda6	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
af745dae-eb0d-405b-be07-8e623e0409a4	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
b500a1d2-6cbd-4f55-b631-13c3e5a48b16	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
10fa7a81-f1b6-4e43-a8aa-cd407ea550a1	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
530ce8b6-b750-4fbd-a5f5-531dcb5d321a	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
f85dfeff-91ff-4ea2-9e64-2cd8833b6f41	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
61d74716-b34b-4eb8-aad2-5e9dbd15650f	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
11bdf87e-f994-4c82-a2c4-5d797925a4e3	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
205a16b7-c761-4373-9d62-dff4288008cc	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
56fc22ae-f31f-4a26-9f05-a91a61afcead	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
cbb222a6-bd6c-4215-8a21-bf947c176696	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
1476e5b8-1d58-4a9a-b296-82691b76d490	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
75531240-5de5-4b7f-b4c3-f813a8fcaa89	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
9b595630-7004-44c8-bf47-2a513fc8455f	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
8c1c73eb-16b1-49e9-a443-114dc3d9fd76	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
9518eafe-10d5-413d-b15e-b93289908a19	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
d22e2856-a471-443c-8123-613e24fb2af7	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
da61ef71-dfc6-42bb-afef-3fa1a988e2e7	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
0785166d-af6f-491d-80a2-e30bf2e1e794	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
fa0a37d5-29da-4b9b-aed9-7738eaf13635	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
1454fbdd-cbc0-4a5d-84d8-24eca1d87636	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
4b08d078-f4de-45d2-b604-57bcd1e9ac86	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
4ef02a3b-ca96-4154-9149-448a073edc49	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
5f9b1cbc-b716-4eaf-ae25-d559aea22e37	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
7d6f607a-9773-4722-bd10-42c15aa18e6f	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
98b7723b-08c6-4319-9820-461a5c3b816c	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
ae7ac94f-fdd3-4b8e-aade-3a6ee5f1c464	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
8a38947e-2e3e-467e-b2fc-c26fa56285a4	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
75c81a34-95a4-47a7-b19b-a8e58305633c	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
b907d17a-c7a9-442a-9499-1aac050fa814	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
a644b6f4-cfc7-4716-8bdf-47d244381aa9	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
3a167275-6c59-4088-862e-d624d0a2b994	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
af65e61f-242f-4296-806d-8180f40fa9ec	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
a5e5e69c-cc3e-4f8a-bfc0-7e1d12eb5812	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
e89e0f27-9c43-4ae4-a16d-a228163c8947	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
42cdf891-af98-4302-ad21-1a458f763c3b	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
90d479f5-fcde-47ae-bfed-ad5e5d5687ce	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
3d264063-8e68-4fa0-b5e4-54898576cf03	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
2b5aa101-a08f-4cf5-b0fb-355787f96703	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
5975182a-da4a-4c55-8748-a9378dcf4d19	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
e4076428-b90a-43a8-ae1e-a8cc9946fc3d	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
afb8f82e-6521-4ea4-b30f-f85c1bbe09e5	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
26b4ba39-56ec-4836-a592-b9f07848aa08	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
d0b19a3d-5444-4e7d-a4ec-32dc2ebbc714	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
1c4b4963-2b21-4329-9af1-fbfe3e09d991	d0110aa9-d621-4b91-8405-8a3cff85eac6	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
95aa0a9d-18c3-45a6-9c4a-42748a46045a	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
f4f71c9b-7b34-4fc9-b471-18a6115ff26e	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
daa704c0-d493-424a-bead-51c32673f68f	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
ae69104e-2d73-456a-bb42-fdc0caf5676b	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
5f624b76-5182-4db8-88c1-6fc54fb2089f	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
71c25994-a9b1-4344-be06-5bab25ec2830	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
cf7c078e-0c69-4809-b802-f97a6bc358e2	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
a2f55c44-2579-4030-b72c-d31001c681d0	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
d0c0a828-84b9-44df-9605-3ee24b66c230	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
3f9a99ec-4754-42c9-8990-77493fa873b1	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
dd36cce7-355f-4aae-8891-593626706e1f	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
fa996904-4c55-4bb6-a0df-8ef4eed354c5	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
82dac612-b085-462a-b89a-88153b968990	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
e8839408-d92b-4715-9a8c-170df4454ef2	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
ab4ee6fa-3bbf-4ab2-9393-aaa35b52839b	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
1fdb1a39-36f7-47d2-828f-d157a9783585	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
af06f600-6893-4d23-af71-15f9a71c6d7c	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
8ae82a9a-73a0-437d-861f-2c46e743edec	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
8ec4cf69-d94d-4827-bdf9-76f9127aaecd	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
ce95569c-be0e-4bfb-aaed-114355aa0d12	d0110aa9-d621-4b91-8405-8a3cff85eac6	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
81b3393e-6742-445e-a2c3-0b5f4cb65842	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
95b37d34-6e1f-466d-a734-11e179d25c57	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
d7f158bd-a18f-4369-bc70-68c9a544211e	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
a7669abe-99fa-4019-8469-c88030319327	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
425864c4-c43e-42cf-9b0d-38849d069c89	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
665c6a0c-7290-4526-bcbf-ac099d0a58f8	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
c5ed0eca-069c-484c-93b3-0e5dfabfde68	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
10a19b16-5aa3-4ed8-a26c-d790df5b339c	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
52b3e271-5e46-440e-a920-d134e4169f93	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
8a341268-6b8d-41cb-8515-6e179852ef59	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
2810bfdf-9d78-4523-92f2-87ddc390669e	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
8a905927-d989-4307-890e-80f3633897af	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
1ba639ae-8aed-464a-9431-e011e4cfd874	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
91a30767-59d5-4129-ad68-4428c1e45135	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
71d54183-1ed9-4625-8e44-5520d96c045c	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
55633aee-0189-4506-891f-313121e457f0	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
dc8f2fdb-a9ca-4a4e-a9b3-44379a6f4c3f	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
0d5ff96e-55a3-46bf-8b06-67b182eecb33	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
7296ccaa-1f7d-4b12-b570-329c8a4ae502	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
ca18497a-dd5c-4d85-b548-d3979f87c700	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
051d687c-c48a-43f0-9a06-10729f5a5e83	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
cfe3bec7-29db-4a32-a655-27418c23a18c	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
e89198e6-9961-422d-b0f5-b9bf91aec2b2	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
30865678-859a-47f0-a122-b13570aff0f2	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
3518c127-0dc0-4e44-afba-7426bd70ac60	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
9fcb7c44-5bb0-4bd6-88bb-c4202f245844	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
580ca63c-69aa-49e7-9957-cde401222963	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
087e9ac2-ce0d-4972-91bb-9e84abdfb4e3	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
99e453fc-5b86-41b4-985c-05d592ae8428	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
83dadffe-9ec6-4bf2-9ef2-bbcefdd80d88	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
f1cc9cc9-915c-4a4f-9647-26d7843a0c27	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
dd4c536b-5042-40b5-aade-586d0c14c1e7	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
16eb8e2e-6ba4-43cf-991e-4efb122a86e5	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
a733ce17-9110-428b-a23f-b8efafe7cfd0	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
5c2a37d6-6c70-40a3-b84c-4a322ce02b62	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
913e228d-a788-4954-9cb6-d56b8966aa19	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
15685f04-11dc-4e33-8917-d8ce1d27a34a	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
9301b347-7ee4-4bfc-8a16-25225b856e28	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
8a065e00-602d-427e-bc07-2cc6ca842f00	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
e88405ae-16a4-4039-bafa-42a9469c3fb1	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
6821b9b3-8a3b-4c12-9a1d-7e87d7178d16	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
44e58973-bbda-4cb5-b980-3ef6ec2fcb8e	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
80c83b82-2340-4921-9677-91169ea164a8	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
218d9bab-bbdc-470f-ba66-98ab95d3fc06	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
18bc1b21-754f-432b-aca1-ce408c2c5165	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
959714cf-c991-45e9-a17c-ddc7636173f3	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
1da3e55f-18af-47b7-8ec2-75e25a21ba4b	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
c81ff20c-27ab-4226-85b1-dfc703b9e453	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
d867fae5-2400-4a51-9fbd-d6faf9708ff5	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
7ae67b83-8ea7-4dda-888d-558b82f633ed	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
52b685d1-f09c-4232-8142-e7add2ab7692	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
1229d05d-4eb3-46fe-82c3-3066df4c35a2	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
7dae5628-fa8a-4dc1-89f0-1ebd0ff9f300	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
0981a41b-27be-4ad8-8b0d-3711a0dd64a8	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
5f2658d8-c074-4588-8b04-61536fc26690	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
924aad8f-afc1-44b1-bb01-dc44ba2ee259	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
5a23d2b0-4851-407e-b730-23bccafd2660	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
4a92ff51-3437-4ab6-9385-56ba95979a1c	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
ab1c03f2-9912-421f-87d1-b7c099894705	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
6ec97907-d346-4660-87f5-65d82332036f	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
b048d797-c64e-4ea7-9269-705353a17aed	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
addaedf5-4266-48fa-8788-63a686d54861	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
564a8f26-dabe-4c6b-af71-b00a37fa77df	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
55a2dfa9-aaca-4827-9342-d3b6ae5a393e	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
ae81e809-ea28-4282-a365-43af29deb7bb	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
9de9c43b-a77a-4cea-8de3-0c5d4428417a	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
d555d65f-2f5d-4921-94a9-ceb295934c2f	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
4c357fba-9bf4-41ac-8bad-1f1e0d2445fb	6caebd8c-1d89-4656-957b-7f91e036b116	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
dcef14cc-1ca3-4861-a59d-18825a02ac8d	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
90113ab0-0909-4291-836f-1e72963878a1	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
ff05dae7-b509-427c-9d71-ba86e4dcb3ce	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
551f373e-56bb-4e5b-8606-677e3c77e03d	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
9e8fc1b7-c5cd-4ae1-83ed-5b7602b741f7	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
a166b7fe-a0fc-4793-b830-5dd849c6ece7	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
b99e9427-ed7d-45e4-b055-3d8095861bbc	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
2fbfae95-cabf-4192-856e-c8413d252b97	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
5dba6142-17da-42d1-bf57-b1e133d15465	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
a8aae6db-37fa-407e-b38c-9249037c009c	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
4db1f370-129a-4b49-8e97-24ddd507c56e	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
9ea8ef2e-31d0-422f-b1d0-3cedf5b085bd	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
aa54e526-b860-40b4-9f93-aa20d070bd15	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
86e66b66-2a89-4331-bddb-31ce802216a1	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
b04425b8-c22e-4a41-b42d-cf403070c806	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
1933fbc9-0d28-486e-99cf-ac322c1df8bd	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
47bde992-ce67-4dff-8ab9-7720365053b2	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
5ac1e68b-5eff-4ff8-9e93-8cc3b214b91d	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
1722dea9-66a1-492e-b92a-4a111e5b2dca	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
740c1fba-f68f-4c50-a745-b481114fd766	6caebd8c-1d89-4656-957b-7f91e036b116	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
37f03be3-7d5f-406f-805f-50214a3b4226	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
1cabbfb9-7564-411c-b088-6ec568965acc	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
27323b1b-2292-4e03-97dd-e41a9433facc	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
03a0eee8-df76-407b-9177-f0227fd56135	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
b3b5a38d-e9e4-4d13-bacc-949291c3e2f8	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
c1877192-23d7-4c3b-bbf6-7c0b1a7ec240	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
e44a9ccc-7a36-4627-85da-f0b42ac3a9d1	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
ffe8cecc-bbfd-4a7a-b7ac-6f2d4943bd66	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
d893175c-8c68-42f6-ad1c-1f1a64488431	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
d5c52385-210b-45ed-9ac1-3a1f37f216a0	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
c854613c-851a-43aa-b16a-e7e26a0cb245	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
723a8fc7-408d-4ee2-97e8-b8f31255b0cf	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
3e2ef6fc-fd0d-4add-b706-c086cb6954ed	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
81fbc354-70b2-4091-b6e7-9baafb09d2bc	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
322f15e0-bce1-42c9-865c-b467a84756be	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
70f78745-829b-42b3-9e7d-d11834663da3	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
cc7b805b-38fc-48e9-8112-522020290440	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
3a867bd6-2b34-4670-a087-b2544c5d3b7b	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
10fbe057-cdbe-4380-b83b-2e715be26c36	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
ff92d158-d642-434c-8752-dc867bc017b3	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
080f0e11-06d0-4bf6-9267-37a7fe251508	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
3f566c82-121f-455d-b790-ca9f4c0ba2a8	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
e892fbf1-41bd-4466-8289-782a58d01e2c	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
254afa4e-560b-4a24-a01b-37fc0b383a8b	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
640d531c-18ba-4d6f-9c31-baac63a5a250	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
8736532f-6cf9-457d-8776-407611cf14cf	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
60ff5abe-8d46-4c1e-a2d6-1ef2946b6159	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
baa2227f-e89d-453c-b556-1309c06c4ce7	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
9ff8c1c1-26f5-4662-b81c-14b709fd64e0	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
145c705b-88d3-4ef3-8d71-e84ef2d9e916	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
b7ba78ce-e23f-410b-b636-392447ee4126	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
9410b17e-aa47-405b-8538-63add9110ef0	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
ce3687d3-c5de-41b4-b560-eb7661f19f54	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
526a12a2-b7fd-4135-9fa1-30d40f74acc4	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
40dc6527-e10f-4d66-8c9e-dcc264ff42f7	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
f14cf24f-944d-4116-bb00-8f19e3469859	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
e095f632-5b20-4fb4-8443-f635700a40d4	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
96d79241-609e-4274-b460-b787e900c323	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
2a7474ab-dd96-41d5-a04e-f79cb22b2fd8	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
8ed21434-a8ad-4228-999c-ebd7dd94440f	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
f875b45d-b6fb-4ecd-a4c9-d6e60a904aa3	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
246e35b1-5435-42b6-a826-1cdf18157542	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
cb84b8b7-51a4-4191-b591-7a5689759b36	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
aa6f9c61-2451-4784-9495-1ad948ab8c5d	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
6e775e03-b870-4bce-8d75-d17e78b71e02	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
888e3a8e-955d-4e11-89f0-8b1186f2ba1f	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
2e4703aa-303d-4c63-b724-ad72232fd5d4	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
215cb254-7c30-4110-b244-7811d43a4bf8	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
890759ac-c3e4-485b-b60d-bbedeb067d5a	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
b73c825f-9bae-4628-8f20-ba22639877c6	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
456a6c29-5b47-459d-b6a6-f5c194d23856	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
25d0e519-2d1e-4ee8-b018-f5e15634c5b2	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
79ced8a6-741a-4f5e-871a-44a4a2b4a6e9	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
c4892764-6667-4c32-8d6f-bc7e856e2f6f	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
6de107c8-a4d0-45d6-bdd6-a1f156998bec	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
f6dc45a3-1a26-43e5-b18b-5417e51cfff5	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
44e7911a-abf8-45dd-a6e0-1d2bb908cec9	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
837c3178-51af-4236-a195-950172158227	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
edc5f3a5-9ec6-4d44-a147-e3bfcab1b7b6	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
fc0de291-ad7f-4360-939d-003369ce7032	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
7c2f6a11-0cae-4c46-b640-a6c6e88d6e37	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
c1bd0f32-de58-4114-9c59-d09aa736dffd	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
15776508-1f55-4b57-9505-033baaf51eed	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
d43ccb5b-7dca-4028-ad23-44adaaca5e13	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
eae0adbd-d2b9-4fbb-aa56-dc83eff1f535	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
b99e3457-b2b1-435e-9859-a584a4e29c97	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
2dfc11ff-2554-4177-8e68-4c294495c307	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
a1ee56f6-498c-4e7a-8b23-700dc277a268	40f9807b-4f8b-4d94-b8fb-4523259a5513	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
bc3be002-680e-4fa1-86dc-da5f8506386d	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
38c6090e-02d4-43e5-bb21-b21af6eacf46	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
d8dccbae-f53e-43fb-8c67-f53d10337235	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
dc02a0c3-242e-4918-b795-85fdeae950e7	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
8701ce21-a384-432a-ae4b-c00e1a005328	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
0d605b81-0a86-4aaa-a79b-9f3878562256	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
b8326914-3e3e-4974-9f5e-5afe38bf96e0	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
7bbc4297-fa46-4c53-bcf4-d05e0e1c7359	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
29dc7497-62d8-41c9-a7c1-f1c1011c7f77	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
5de5de02-b09a-4a18-8eca-e78d3c402d84	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
ec0b7d49-ecf0-4f39-b336-b4f4f3078a1d	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
7b4d11c3-a5fb-4f28-9a0d-8f0defffddbc	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
d6fdb6c2-320a-4005-85b1-a4627edfd8bf	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
5a42dc04-2e40-4abb-9418-ef7006a1b8d8	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
9d0fce07-2faf-47ff-8aea-1059ca24e444	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
b8f9756f-e26e-487b-bbc0-10cdaec303d5	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
bb073bb9-6412-456b-a54e-93b00bfe3ab1	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
75a0d94d-9d61-498c-a695-d08b93c0520f	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
befc68fa-1e1f-4387-8147-52733506ee0a	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
0886aeb7-ea62-4649-8c6d-19c9030bf74f	40f9807b-4f8b-4d94-b8fb-4523259a5513	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
0c95bb61-7d37-4aed-b735-bfed3b449436	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
001c4cc7-f991-4363-b1cc-8b89e1c72b5c	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
5cb05dbf-ac30-4043-b0b3-e485b63e39a9	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
5e0143db-09ee-472c-9136-d5612bd2ef20	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
c05a14f8-d976-47d6-902e-317fe1bf7459	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
fdb150fe-1139-4d12-a5c3-804dac529067	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
ff181c33-be0f-4f09-a464-d53420ea9fe2	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
c2f0329c-08c5-4c30-8068-2c838fc0673a	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
92e4c04b-70dc-4466-bbe9-dc010a440ee7	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
541c7681-add3-4faf-b910-37b3a05f4dc3	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
6481e504-39f9-4266-85fa-090615b81408	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
05496cc8-5208-48df-9863-b4f15cf70bb6	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
0fcf3cb4-bd9d-4ea8-88a6-3abbde9be6df	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
2dba663c-47f4-4cc2-96f2-35560e792a5c	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
5eb0ca6e-f3f1-4029-a1a9-70d06f0e4a63	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
7543feec-d8af-42b4-a547-510d175c3bb7	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
073538bd-8a66-488c-b2a9-78484531d874	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
9314b98a-1f87-4b3e-bdb1-189d50530846	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
d19081d4-49b8-4792-b26e-0a954d117b12	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
dfb3f295-42d8-4ff9-ab1d-f9a2ce16eef9	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
1aff7c7a-eec8-4b62-8548-ea40ff0f4f20	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
11648ac9-f76f-4881-a843-490e1f5aff99	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
dbea7feb-ee78-46d9-99c1-7118c410e41a	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
0b46a106-37b0-4fdd-a19b-40455fcf7f7a	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
85347df1-621a-475e-ad96-c97926e1aaa7	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
40cea5ea-64ec-4eb6-aaa8-7014bf4db576	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
ffe09db6-08bc-4d14-a4d8-19cba27ca7fe	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
06a08bac-b441-41ac-abb4-16059494755b	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
a75cd357-7fc6-4564-a895-45a7b2ba37d3	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
705c23d4-75c4-417b-a8a1-990d4401e5d9	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
b07d3008-e064-474c-aa6b-961b42f6436c	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
512b836c-12d2-4229-8267-5d64480b0804	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
d2ede4a0-ce88-4be1-88f3-7868207fca03	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
78ac218b-52f7-4958-98af-1220de98f746	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
0ff2871e-2a92-45fd-b352-91910215de5b	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
d9dfab0a-6575-4262-9221-1a91bf1908b7	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
19c3fbf7-9ff9-408a-9589-11f3d897ff39	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
ae2e06d7-e5e3-4274-ac9e-6a86db5d521a	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
161edb66-1c90-4dc2-8de8-4f0371912f6a	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
df7e483f-8067-46ec-a487-d6d5e57d9d94	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
584d9fea-124d-49f9-8ab7-3cc113fde475	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
1c917e57-b070-4a4c-8b97-6c60b07bea12	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
ef3b5f2c-c407-40c1-9048-2d0d60327857	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
8c202bf6-a61f-46c1-a4df-d17b88e07be6	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
5845c065-cf1c-4e51-a2db-09626d544a80	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
21533f4b-bce6-4317-a115-e02bf53f7215	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
703cddce-8634-46a1-a934-4b766c7231c8	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
723e0652-0773-49f3-af2b-1297f996b2fd	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
c2a17fe8-7873-41f8-913a-27c2e3c25217	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
73a3a220-6f24-4822-91fd-43416c7d8275	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
1e88264e-446c-49a9-833f-6b3edfda704f	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
d924112d-e190-4f0c-af2d-949f596f2ee7	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
996e5930-36c6-4d76-890d-26e08419e35f	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
7bf6e8d4-3431-4045-aca0-129218bd40cf	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
d15ac895-d758-4697-845d-945724613018	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
31a9f80c-56df-445e-b798-7ec547ebf735	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
00e71ba2-c576-4215-9aa1-7ccc54d104aa	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
7dacaeef-9867-431a-bef1-1230c37e3061	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
083f032b-39c1-42d3-8a2a-d1caa5f49031	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
ec824301-9c94-453e-90d8-f00cb48ac71f	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
5b39ab71-fbd7-43b2-9e26-2544899fd78a	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
06299c26-617c-46af-8dfa-024872437f95	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
43e0b3a7-d5ef-4cea-bf0a-d187fa9814c4	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
5568b4ff-e440-438d-9cbe-ba0177930192	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
3e0b7bf6-d9f1-4782-be93-b11d12d1dfb6	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
5d284d0b-195c-4ad0-9b77-efcda8ad9069	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
c1a9f81b-be44-4898-a566-0795a7ec3a99	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
3a43e4cd-0ebb-482e-bcc3-c84477ef591f	f1ab5868-4dbc-43d2-903f-6a3d809becd5	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
c2a71209-8320-41cd-9fe5-ae427ea8042a	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
84c3787d-937b-4cd7-882c-ae6853b33aaf	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
fd97d511-c06b-42ce-bb1c-3ee4b03a5137	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
6a6ea5c3-a470-43a4-96ec-e8bea02b9bec	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
b2c91cb5-9949-45d6-aefa-17dd9996d4ea	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
dcf9f814-709e-4208-bbb7-59962a43ef09	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
122a1c0e-dbe7-4b32-bdf1-2d1ab4f10173	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
7838de3f-205e-4834-9ff4-e607b43ff890	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
14765022-0717-4b21-858e-7e5463846999	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
c6a26fda-c487-41c1-a48e-e01cdb1a1f56	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
22e64b23-45c6-4348-9ea8-c4bfc667c6ef	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
cb613258-e002-45dd-ac70-c33ba2d40823	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
079972f6-99e3-4e40-8cf5-615d6cd9de31	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
755aaf60-5cb5-4dcc-8202-3b747e313ae8	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
78d2d6c9-491e-4003-b7d1-7233b931441f	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
fbd59c27-0792-4c04-a4d9-e3524296c4e0	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
99f386fe-2327-4662-beb9-3c14a76bfa46	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
b926415a-1f9e-4f68-9cb9-356b705fd88e	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
6c55253d-c273-42f2-b8b9-b0b26a7c304e	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
55bba62f-78b5-4680-b51f-93afdb8d4f89	f1ab5868-4dbc-43d2-903f-6a3d809becd5	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
e7a17d9b-d6aa-47bf-bc2e-e3b4d9835ab8	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
2a364f86-6fd4-4a3b-a651-4d229c2dc706	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
c04b36f4-6fe6-412e-8798-a9e8a67c3889	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
8ba8363b-c4e8-4b8b-b333-7b2bfa1e4f54	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
7f22d24b-ddba-4294-8340-6ce75e4a517f	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
bde283fb-54c2-4c21-9c2c-dd05ad2fbff7	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
ba272481-89f1-4f5e-90c3-a227cc97d7b5	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
34b3bef4-62cf-4459-99d9-33d50fc72767	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
962650ca-2135-4575-8e09-e0f6359e1071	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	1
68048a04-8440-48eb-8dd7-45ef6c8e58da	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	2
1e979078-c3ca-446a-829b-29e3843f2ed8	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	3
26244148-310f-420f-a95e-f0371a6cb090	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	4
a7afe052-ff53-41d6-bab7-4558508c9ba5	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	5
10d8cee7-2194-4cd1-a50b-3fc21d494e4d	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	6
3925a4d5-4f41-495a-96c5-556f6fcd4974	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	7
2a0d8149-9528-4a02-b5cc-bc82d6ea5623	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	8
1ec5dcba-260f-45e6-810c-aad74831a59c	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	9
f46dd161-6fc6-4976-bdd6-188694187e04	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	A	10
6c10fd49-243b-4c3f-b277-a5af63699a68	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	1
4c6ce716-82ad-4080-9e67-3116b2f6015e	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	2
83d38c0d-59f2-4bb7-bddd-86f462b6fee2	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	3
3ee5cf1e-4866-4c4a-8dfe-b8c0abda3f3e	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	4
bfd7340b-7f57-4b13-9b1a-4f671ddf09a1	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	5
799a8ebc-21dd-499e-83ec-3f763923e9de	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	6
923d8399-9b93-4623-a59a-c44018ead4c9	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	7
ffaa99ae-2862-4e19-9ef7-35f6ded9a2e0	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	8
7887447a-f4d2-4820-931b-a967a1a0ce4a	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	9
3df60e89-ac86-4ee1-bf21-b6981dcbf7cc	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	B	10
4e3ce301-7444-4764-85b9-7ac7ec350c4e	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	1
ee002da1-adcf-4d81-8b60-b469f74489ca	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	2
1d6c3f2b-c211-4749-b8fe-3230abfdebe3	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	3
0171d6d4-86eb-4139-92c1-0f6f827143ae	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	4
3593a77c-7062-461a-8158-7d91a3f0f988	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	5
926b78ff-c954-4b11-bd84-8fcff0a346b7	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	6
9500c0a2-729a-4b86-8a47-7adca9e561e9	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	7
e6ba4351-7920-4c41-b94a-c726714cf7dd	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	8
d7718260-d31a-4e4c-8c4c-2d8b4bb12aa5	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	9
3617214a-2955-4a97-bbdc-9d3639d1cbeb	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	C	10
7e467cb6-1e52-4a9c-a9d8-efff16be1d9d	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	D	1
edb64db6-3acb-48d7-a610-7ab95713bbba	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	D	2
500514be-0642-4e7f-84b2-78a5f46f1d62	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	D	3
bf08f172-6431-43ae-9ef1-813528e25da6	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	D	4
eaf6463a-4a73-4942-acbe-df02b6fd6a84	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	D	5
5e807d3c-cee0-4114-b4e4-44d3e451d787	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	D	6
8555afa4-e849-4a2e-b801-dcf4b40947c2	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	D	7
4eb64533-ca77-4488-9ff2-eb9478cb9412	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	D	8
95fd27f3-e31e-4fa9-aed2-4e8e17a6bd39	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	D	9
6af4bd15-26f8-4894-b07b-a8a632c40c00	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	D	10
186b4fae-db67-4e9e-8f05-26457f327f17	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	E	1
ef4dc52f-14ba-410b-a356-fcf1297f1fc0	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	E	2
de7bfd06-42d6-4c89-a133-d34e6a6590ff	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	E	3
f22d5893-b93b-4cab-8dda-9f33184c3d31	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	E	4
41f0eb17-51e9-4286-95ef-d026fcdc4120	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	E	5
946ff188-8649-496d-8869-fd211c9e57e8	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	E	6
d50e12d0-7a85-4475-aa47-4370c069e52e	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	E	7
21a76702-a747-46bb-b9a2-f539578bb468	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	E	8
f2be2676-5cbb-4237-a738-41444bb4afac	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	E	9
adc42875-066b-4463-bc77-5bacc2939ba8	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	E	10
383893b4-8420-43d8-9a73-72af6d2d493a	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	F	1
c45e400d-8a08-4114-9e23-f4251f8ea934	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	F	2
587d3537-06cc-4315-80bb-6107f916b2a6	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	F	3
a4ab8dce-9d67-4661-9bcf-fa03bcc5b833	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	F	4
527a328f-a25e-4ce7-9313-e3d6fb5dd94e	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	F	5
b569732d-e2a5-4b79-9396-e09b10059c4b	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	F	6
2125f8e9-7be7-42c6-84fc-385c018f1867	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	F	7
ce6b0ec3-1d13-4452-a228-7d7ab63957f2	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	F	8
a63f1c33-f84b-4e9c-b33c-d8e1a09a9604	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	F	9
f524724f-38db-444d-9227-cd0892b1ebb3	01ff3998-0aec-4109-82c8-b1be3742d0d3	22f67c63-bc15-4006-8bd3-0ab86720b908	F	10
8b52c6af-7db1-4748-8976-3eab548e686d	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	1
04c98b5d-5536-4c44-be27-60d108ee499b	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	2
b4cd9afb-06d5-4690-af86-a1539e63bbee	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	3
3dbb1c0e-e892-4c04-af30-fabbbcb62889	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	4
1f1cc7f8-72dd-4411-b1a1-ffd69d8eb314	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	5
32d4f111-c8a1-4115-9eee-24419a351dc0	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	6
a228333e-2a1e-4e0d-9bb3-eeaeba1d031e	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	7
10fab1a0-e036-4230-877a-a8e855dc20a5	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	8
249051c8-e373-4111-be76-2373ec06f8cd	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	9
e104a487-4e1f-4289-9681-54bd0abf88c8	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	G	10
e65d17b3-5a1b-4c9c-8d82-ecc0fd6334d3	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	1
179b45d0-f8c8-4f0b-803b-f0267bed0408	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	2
e3ef16ce-4fe4-462a-815d-9e049a1680b0	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	3
a9396683-7c60-429a-8a00-b3ce1ebc18d4	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	4
adac5edd-7284-4a97-8bb2-29558b19f3dc	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	5
d335da96-adbb-4b50-bb7a-4359d983bc82	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	6
58409114-021e-46ab-9be8-443ffa90e2d6	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	7
222be06c-6984-4bf1-871c-53cd24ad9b04	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	8
15dd351b-b0e0-4498-8288-c625ef966dc9	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	9
739076b6-2efe-4a92-9cbe-5f590b8bc8ca	01ff3998-0aec-4109-82c8-b1be3742d0d3	b9f40ce8-06cb-4a3b-b033-5929f75ee39e	H	10
ee3e66d6-6f3d-44bc-8ea0-a888bfa694b7	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	I	1
2d0fa616-73b8-4dd9-818a-49b72e97c432	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	I	2
53aa8d8a-c971-40f1-b27d-74b33218f6b1	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	I	3
d56d58f3-78c0-44dc-8100-d96914ae98bf	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	I	4
ed0b4f6c-3fb7-4dce-af91-28b06ba246c7	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	J	1
7b48e460-e170-4fe9-82b5-4afa24a79935	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	J	2
a7640573-100c-4706-881b-860fbaee14e4	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	J	3
9ca564ca-03db-4f63-93eb-94ca76da6d2d	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	J	4
536a9b93-355f-4624-9209-2182b7a18442	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
236d97d4-dd52-4392-9da8-588729c7e1c8	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
486d3ec4-7a0a-438e-903f-5c198899cc3b	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
1de5f82e-3d35-4cba-b276-3b1bc84c1085	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
1b42f114-d7df-4140-a34d-0783cd218d87	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
21d5680f-ba43-46be-89a4-1aa189956d5c	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
b518701c-71ce-47f9-ba33-5b50c03c2867	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
de742659-b12e-4c50-87de-e24221059fe1	67746a7f-9a3e-4066-b7ac-965f8012ebe0	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
bb41df99-67b8-4cd0-8b43-d1209e49812f	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
1123cbfc-ca51-4fbd-ba1e-c0ba48f147d2	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
87c33f1d-2566-4124-952d-d2d1d71abb58	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
dded1a99-e576-4c12-9fed-f83a71fb8502	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
c35d7142-de0c-465a-9a4a-1222bb4e38d6	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
f8221973-3209-44eb-abdf-96d36b284b6b	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
6beb8639-7b42-46fb-ae50-f1608282bdd3	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
f5da22e3-d593-4de2-9971-be0a2210eb82	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
25d3bc76-0d4b-422a-93ac-730b031f203e	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
c5efc85f-e95d-475d-92cb-f914b44c3ffd	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
d3e5720b-63d5-402c-8002-3881410d31a4	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
139266a2-8eba-4066-a4ae-5a75950f0618	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
d975b1f0-c48c-4db6-b6f2-8cc2625350ab	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
1810f49c-fe77-4547-af93-8bfd154a988e	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
b800e54e-9d15-47ff-9230-8b1a04664128	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
ef7b8ad0-7e7b-45a1-9bed-7e152c8bb325	7f5da690-5f42-4dff-8b91-2a62900b4402	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
f0c2127f-3613-458c-9ac4-2ce10cac13c2	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
fc9c772a-1322-43b4-b8e2-29478a06da78	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
a177945f-51fd-4b00-8372-61a97e75c421	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
81fbaad4-ef59-4dda-aaa1-ff10bf182f40	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
df1c5e62-3fe8-46a4-a2c1-deb115886dcc	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
c9be5015-c29e-46c4-8116-3c5ba9985b12	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
78856a19-6ada-484b-b149-a8cf03d37eb0	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
20e6f611-f3cd-4520-987c-6026025d1bbc	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
78d12519-9aef-4968-9737-b4bb79ba56ce	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
ef3d7858-8f1a-4828-89c9-e85eb0a4fc00	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
eae56178-36c4-436e-9550-81b831f182bc	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
2780a15e-c2cf-46fe-bd2e-1174a176e435	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
b3b7e8a6-0b3b-4216-9c0f-961c715718fe	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
99cb78af-54b4-45ac-b3be-43d4cecf6117	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
e51da2ae-6fa5-404b-94e6-fb0c2851e086	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
da9284f2-acfa-4bf8-b238-a662baaebe54	aef42a98-9872-4085-9f7f-211d132b11ec	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
211536d5-0804-4438-8bb8-62b5dacdbefe	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
24ec0ae7-2643-4b30-881d-af277a774253	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
c7f9d459-9e6a-411d-abe1-383494e3c1a8	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
e2d11ea5-8488-4c6e-8aca-c883f6111068	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
015e6167-0226-4c07-a8c6-1cf9f1d29ce2	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
649a952f-1301-4419-bd81-5468bcac1818	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
982f72f3-8b35-4ede-a82c-710e352cc6b6	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
babae32f-e3ec-4bf7-a0b6-13330a6d3b7e	88aaf4c6-9e72-4375-a597-ceaa7e655726	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
1591b362-ed4e-49bc-8fcc-ea441ac417f8	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
17c5a466-13dc-4ae2-94e3-42eb79a9b50a	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
7daa1622-32c9-4ed1-9d3c-ae2bcdc3172a	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
1768b87c-371e-4d9e-b135-a49a95c89014	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
7a486af2-f53d-422c-b51b-e786a141ae2a	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
64a07e7c-e6f7-4a9e-a0b6-84835c099900	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
87e35bd9-39f0-43c6-afef-e2de732a07d1	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
99059cef-9e80-45bd-84c5-abd319e8a4dd	71b4fa95-1f31-4945-8dca-46344ab5d599	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
a4183f91-7f0d-43aa-aa65-24dc38f73323	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
153abd70-58b1-484a-a315-55585a626460	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
df4ce5dc-143a-456d-bbdf-70581edb7269	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
081a43a4-0e61-4b68-afca-07b2ad93c6d6	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
b0363d9c-2945-4343-9286-e4f4fad050a8	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
5e8fb934-19ba-4945-8a09-6aec6b4f560a	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
5e0fdd96-5151-43bb-8340-2e451eb4a9a3	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
88ccbb57-a3af-4e5d-835e-e2cc84a5bcff	b54d4b4f-37e0-42d5-a409-45df301eb14f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
385db8d4-54ac-4ec9-b777-d4157dc1ec35	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
8fdd1b8a-907b-41af-8a55-370551696e52	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
ad32776a-b4fc-43d6-b0e9-5458b781fa56	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
1ec701b6-4591-46ba-b94f-70a7fe84ea7d	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
24a0ab2c-e474-4f9b-b181-ca81c99f547d	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
6af6d146-775c-4f88-9b34-d5a01f1e219f	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
8a6eefbc-eca2-4063-b5db-8fb774ac2f39	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
8f2a4bd2-b6ac-4a83-bc32-c0817d1cd6d0	47339f7a-abb9-4618-9f21-14ba380d5425	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
bcc82faf-428c-4aad-911f-c9df6b308d4e	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
68591d75-c2a8-4382-9315-d195c408f8f9	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
3f7c0dc6-fa59-4e9e-8e49-ebeb41810a19	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
40436808-57dd-41bb-b08f-a1c25ea11809	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
244461a1-3a1d-4369-a666-bdc9da23cfcf	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
b754623e-f5c0-4932-8e45-3842589e3aa9	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
6f3ac951-e9e3-42ff-8dc1-f934f187eaed	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
738876e0-90ce-4dc3-887a-38e3342a5ef4	5b46e328-c306-4454-9fcb-87c021f4a18f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
d0297700-ad7b-425e-b195-7066064d30f3	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
95a80bf1-b8db-435c-a91e-5a574dbe1a2e	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
76121f4b-88d3-421c-b780-64d4766e673c	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
295e1887-d2c4-4897-b500-a403852a7ec3	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
e8c14e25-1c88-417b-ab0f-d5ec407127f5	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
b96255b8-e5a1-4975-95c4-7a8caffec58c	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
0c8559e4-c674-41c2-b3ec-d087100aff29	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
573751e9-dab7-4b22-8831-c05d9ef3f867	7b7775c6-784b-4a25-a982-4436e7198505	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
999003a0-4692-4cd1-8241-dbc15e918526	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
b38b34e4-99ff-4bb8-ba8f-b94b5a38ade2	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
8e2c1b3f-f2fa-4e61-8121-12f8163ee9fe	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
4bbfc0b7-5bc7-4eed-b9a0-97975a1b1b9c	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
70387b61-31ce-46b8-839d-c8dd214251f9	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
fa11482f-2b18-4484-9128-0b20fd6e7572	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
776b0280-a2d0-4991-ac97-967eeea77ecb	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
8a140cea-a1a7-45df-89b5-96791f23d51c	23a2cc24-d621-463b-83c7-4079e33b2d69	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
90bd4923-a025-432b-adf6-6ef0b09f6dbe	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
5cfaf6b6-c94a-4b03-b71f-4d49ede0f4ec	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
4c09aa62-d766-4a26-8614-cc79e20c3801	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
79588a09-a26f-479d-9a5d-ab9d13d1fe0b	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
18a19320-b9df-4404-8526-ac00c7d3486b	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
acfe7785-62a6-4a0e-a508-8103fe5de5aa	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
d5b9db18-3b9b-4365-aec9-25fff2689c9c	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
8cb7aada-f23e-4076-b5d1-26e92eb83b5e	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
69482145-aea6-45b1-9c5b-83de251a6e06	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
98d5b27e-6f97-4cb7-b80b-52d96f074dc3	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
59748e4d-4030-441a-bc94-ff2c5ab87c82	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
1db32661-e7c2-44b6-9f12-158430e683dd	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
e084c8fc-128e-42b2-a45d-34d4c0b32ba3	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
5cdb52cb-fbbb-4eb7-b704-d79d0cd5c9cf	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
c319fb9a-7873-4e28-a359-f689c6b3dabd	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
e5bc3187-53e0-46bb-a6d7-bb1025297670	6ca0280c-04d3-4615-8dce-04a677a2da42	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
a93c2eb6-927e-411c-81c9-b109f5aa26ab	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
754823c2-1fc5-4a6f-8e91-ec90dead8fb7	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
9bbc0fd9-1d93-4955-9a5e-d58bec546c10	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
1fdb48fa-0882-429a-b5fa-8bdf8fcb045c	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
7ce9e584-f6a5-4312-a3d0-dee3a4fde472	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
cd1a9271-a499-4647-af33-7bf42f1750fe	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
a8f88e4c-48bf-4a7d-9cc2-62abc688ef60	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
4253cd64-9ff4-4e8f-b61a-9301475c79f4	36bfec9f-ffbd-4853-b610-252421f84fdf	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
cfd7d777-c860-4001-b403-4f1b6cf6d654	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
cfb52c0a-cbe7-4c98-a29b-2cb888a46f15	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
e0d9df0c-5628-4e3d-a2f7-703360debb0d	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
6184a387-31ee-456a-aeaa-eb5ddc0dd29a	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
3149460f-6be4-4bdf-ad91-7547fe81815f	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
391c50bf-fa44-4cff-85f1-7c907437e043	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
559ec719-7f8e-47e6-85c8-bcf14e8753ca	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
bb87322b-b19b-403c-8c90-8bf6b8ca20d2	297dfc10-2b90-46ba-a609-4f90eb6e2dee	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
9fa9a6c4-54b5-44c7-b85a-52c0c1306c9d	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
2dde332b-3989-4bc6-96d7-258b00a0e57d	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
06b2ccc2-09e5-4ff1-9510-21f9c7f255bb	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
f68dd5f5-bb2b-47e1-9ff2-7a581092adc4	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
3220251c-a5c6-44c4-b3c6-8d3bc6d9a9d2	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
bdd42c5d-987c-48b2-8e98-004d77b3d95c	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
c81ce092-c15f-48ce-838b-6ea514394dce	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
60d845b0-633c-4752-af2a-0a0932e3570d	fdb18651-6ff0-4c50-b238-6932cf0e206f	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
044db9ff-8e7b-4beb-80b7-a726a16a2a87	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
af9f0b52-3891-4373-a44d-ef2fddf4922e	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
e7d65516-d1ab-4521-a183-fc085ab3c809	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
e9870d96-d61c-4184-8b52-62f933965d56	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
6eac3ce4-f973-425c-949b-19e7e601a673	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
901196c4-edd4-465d-8edb-a6eef6efa6eb	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
aaec3ddd-4fe1-44ab-a642-dd9b8450b1a9	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
5d6f720d-30ce-41fa-aa90-3588ed176730	7dc05d74-75a0-43ee-8586-98654a60f51a	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
7ad521a0-2e28-4f24-80fc-c8e51382321d	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
454e67da-403a-4b4b-b3fd-1761349e2d3b	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
ceacb02e-ec33-40c4-a15f-72295f8648cd	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
cbda1df8-ea94-4d28-abb9-4230924d0c50	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
7a91a1f9-be27-48e1-960f-1be3ddf3023b	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
5c9cd603-0140-4beb-8323-53448f7e080f	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
6e5e4b9b-79b8-43e0-8ad1-1ad6d264ce0e	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
d26880f0-4e77-41ed-b700-8335dc47665b	c62a867c-fa38-4694-a44e-3af9757b4ae9	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
5cc55228-7683-44bf-bdd8-f05e98d4f972	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
ab8c051d-75a2-455b-90f2-659b35ae19af	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
68302af3-4e72-46ca-9e81-562b96d73ce5	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
add4baf2-65df-4ba4-829a-18d14c734803	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
fbf9a2c2-d851-448e-86d1-3f4fe252584c	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
a4f10d16-459f-4758-a406-f2559bcfb852	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
97669ac7-4314-4a88-bb73-aa61c22462c6	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
f698c666-43d4-40ad-8585-429327b7d267	b966bff4-2b35-44dc-a8d9-2952942045b2	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
96626eae-f2a6-4b11-bf2c-9fde7dea4cea	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
3f7da5a3-9f01-4dda-b4a4-f35569e4b237	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
acf5285d-f72b-4c0b-81df-600ae8d13def	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
4436088d-0cf8-4167-bc46-d7e2aa50231f	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
ffe9adcd-547e-4667-896c-d380940704b7	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
04be4e69-945c-47a1-a7f6-165f895ca140	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
a6676199-683b-4167-a15e-82ab8b9a990f	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
5b06e19f-c266-481e-98f2-5a86031a8824	80863d7d-473f-486c-b513-6eeb60183540	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
1cb32f7e-e261-4246-9f75-d10fe427a8eb	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
20aee297-460f-41bc-80db-bcf9cce9aa0d	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
29ca32b0-eea6-4d76-a1e0-906befb7ba4a	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
d4e5f740-ec02-4628-b11f-c834732cd214	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
a5b9e922-3aa5-475c-92bd-5f9d07bb8d7e	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
baae4e0e-0e52-443f-963a-3e465c152e07	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
ec1bc489-384c-4b87-b629-fbce69800b86	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
4880b329-6535-4e44-ad44-ad7146a96cc9	ede64228-ecaa-49c0-afe4-25aac20d18e7	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
6dd437b0-9351-4ca6-b054-3936203c61da	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
258c8492-437a-46e5-9a3d-b14ee01c1862	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
f083af1f-85ac-448c-b578-a24cf01b4472	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
6b08a207-2ffe-4009-b5c6-a8614f1923c9	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
a80cec38-98da-4ba2-b486-15413c28602b	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
13b4f061-27ed-4807-9808-72f1d14f1518	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
b0bc6304-65a9-4661-b7ea-64982f58b614	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
b042cad0-e1ee-4711-bef6-7a968a3e0b3e	0a247341-7752-4cc1-9d81-a27e482a6659	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
6a244ffd-7f23-4819-b580-71134b987557	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
a298c151-05f6-4731-974c-96d028ebd30b	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
d4bb36e4-ba91-4a22-b6be-66afe7c17a73	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
8f57a316-8d1f-41b4-ab19-5b6402c4abc9	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
1d47412d-6850-45eb-bd2e-35fc06d6e20e	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
f4dc5de5-bd41-427e-aaa1-6860586a381c	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
1c9fbaf0-56bb-4344-ae33-3f547a2c4ca9	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
e3449d20-c59d-49dd-8499-fe5a21074b94	bc141a47-14b0-4d1e-8418-4f486b0d8576	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
6b4e6bfb-3528-4028-ad9d-caa8f5789602	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
808a6ca4-bb24-4e53-915f-3ff9fa327d80	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
fa3ff4c3-8e22-4a3c-b7da-a5499c00ed29	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
88a42940-b845-4a8f-a5ef-1151ca7006cd	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
e2c5b408-6829-4c7b-8fad-c06982b656a3	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
9089f3c3-c3a4-462e-9baf-e5914fad04f3	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
452b4440-f051-43bd-93cc-d604c0974a87	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
755ead0c-b409-45eb-a391-4f3cecfd76e1	ad0f5daf-710c-4589-b380-28a8e61beb02	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
82dfda18-3364-4ef7-88cd-7632bb4553dc	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
5fc5c286-1a14-489f-bfe5-4f177ba556b5	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
0274ae53-8c68-4411-af49-44f1a6f09935	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
ae6b0e81-4a62-4caa-b11e-33d48ff7b162	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
73eeeb07-62a5-401a-a2ad-bf1eb722ecf5	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
09803ef2-0b75-4fa4-9464-ff8bb112bcfc	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
ddf3ce33-3d6c-4027-86c0-99f9d7208402	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
39c2dbdd-9d33-43ac-905e-1548bbb5da80	d0110aa9-d621-4b91-8405-8a3cff85eac6	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
b1665c14-83c2-4187-9f7f-3319d3345951	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
f219ac8f-1272-4a32-8de0-917c1db83def	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
583bc879-94a5-40cc-b5f6-dd37c421ed1c	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
a6bcc828-ef55-47d3-b886-497a07a413dc	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
983efec2-5ac2-49bf-85f9-c9065452f6eb	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
aa267525-9805-4ef6-b1eb-e26f00466c7e	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
3fe09210-213c-4d45-9886-2c976201f535	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
f3dd78a4-ccef-413b-b0ab-4df9883ee28e	6caebd8c-1d89-4656-957b-7f91e036b116	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
0cbdb16b-2d7b-4f24-b81b-a9c646aa77a0	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
af5dc6ae-d911-4ebb-80d0-ae5e4fab13a2	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
f91d5828-834e-4a2b-8897-f4a7e5345a53	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
e7f151c8-7831-4252-ab14-6db1c5d9aeb3	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
6cfa7558-e475-4e33-9c8f-3b708172d23f	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
657af525-9c59-4a39-addb-55e5aa3543a0	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
9fce83c1-bae7-462f-96b9-3f0eb6161c16	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
564ca61e-8707-4c6d-810f-6430d3a5f841	40f9807b-4f8b-4d94-b8fb-4523259a5513	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
53fe387a-5620-4a63-a997-80f2a48027cf	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
c40a8f0c-e120-4f51-8b64-27e9f9b7d410	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
057cd592-ba63-4f35-9142-5583a6482505	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
fcf2ad95-3b89-4796-b567-b10e9b67bd13	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
df19a783-e73b-4dba-b194-f9ea6b6d10be	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
896fe904-8069-42a7-8e3c-5c8d912e01b2	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
c969fc07-0062-49fc-86a4-c2a97cbebae3	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
a245abfe-5493-4187-94cf-a0ba0b06b6c9	f1ab5868-4dbc-43d2-903f-6a3d809becd5	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
9ea766c0-c7e4-4b14-afd1-bdf97bbd78fe	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	I	5
86d6391c-b2b2-46cf-b644-d5244d9cd826	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	I	6
1786e8cb-a438-48a3-9127-2a36b139f5c7	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	I	7
fd7e835c-3c5f-4f7e-b233-ce9efe10f68f	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	I	8
44513b9c-5037-482e-934a-82f52fdc387d	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	J	5
35e72d3c-ce61-44f8-9ba5-551a07bd1599	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	J	6
f238cdc4-2bea-4328-8c97-c25b6e43563c	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	J	7
2ac6d993-f681-4343-95dc-b586ba899041	01ff3998-0aec-4109-82c8-b1be3742d0d3	5ddd37ba-17a9-4e23-812a-8545989f913e	J	8
\.


--
-- TOC entry 5318 (class 0 OID 26275)
-- Dependencies: 247
-- Data for Name: seat_reservation; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.seat_reservation (id, showtime_id, seat_id, user_id, booking_id, expires_at, created_at) FROM stdin;
f2fb1e58-5493-4686-a79e-123006bfb961	278232aa-b6b7-4633-8bf7-30d804cc36f9	1ae91091-f6c9-4acf-bb6b-731320e8c546	14afecd0-904e-4d94-a452-228dcee00871	efa6d701-9266-4184-8d46-8188dfb57843	\N	2026-10-05 04:46:50.594+07
e28a59d1-8a8b-4f9a-a25a-1a8e29d62118	278232aa-b6b7-4633-8bf7-30d804cc36f9	2e6d9147-7eba-4085-8efa-dd63b491d04f	14afecd0-904e-4d94-a452-228dcee00871	efa6d701-9266-4184-8d46-8188dfb57843	\N	2026-10-05 04:46:50.578+07
7b8e2f21-b980-4790-891f-8e4cfb5d6e3f	278232aa-b6b7-4633-8bf7-30d804cc36f9	b0e35393-117c-42ad-aea8-787524aaeb8b	14afecd0-904e-4d94-a452-228dcee00871	efa6d701-9266-4184-8d46-8188dfb57843	\N	2026-10-05 04:46:50.592+07
91edec14-6b25-4256-9f24-3bd287a46b26	278232aa-b6b7-4633-8bf7-30d804cc36f9	f07d7aa3-e5ad-4043-9f8a-9e0ccef440c5	14afecd0-904e-4d94-a452-228dcee00871	efa6d701-9266-4184-8d46-8188dfb57843	\N	2026-10-05 04:46:50.597+07
a1877823-644c-4553-a95a-558c9c056079	e8c41ff8-6f14-451c-8188-a155b3dbd655	078c1c05-36a9-48cf-96cd-7bab7e0d6e03	0532e415-d82b-4cc9-9575-3164a62b9134	4109d63d-9fa4-4b79-9b13-10b6859c9fb3	\N	2026-10-07 10:09:23.1+07
398950d9-f51b-4c86-bdae-adcceaa857e5	e8c41ff8-6f14-451c-8188-a155b3dbd655	a48858dc-0c85-49b1-a491-34ef2a4d3986	0532e415-d82b-4cc9-9575-3164a62b9134	4109d63d-9fa4-4b79-9b13-10b6859c9fb3	\N	2026-10-07 10:09:21.891+07
f0b036b5-38e6-4db7-b0ba-0c22d279b1cb	e8c41ff8-6f14-451c-8188-a155b3dbd655	790f8993-7733-4a80-82d6-ee0f1c12346f	0532e415-d82b-4cc9-9575-3164a62b9134	4109d63d-9fa4-4b79-9b13-10b6859c9fb3	\N	2026-10-07 10:09:23.584+07
105f1db0-3c7a-4b65-984b-a0a2b078fec7	e8c41ff8-6f14-451c-8188-a155b3dbd655	88b4a238-d167-4c04-b865-48d331065342	0532e415-d82b-4cc9-9575-3164a62b9134	4109d63d-9fa4-4b79-9b13-10b6859c9fb3	\N	2026-10-07 10:09:22.328+07
6ee28f1c-3072-4556-80cd-0f0de37d766a	546976a3-2dee-438b-bc78-1dd0f3a04270	526a12a2-b7fd-4135-9fa1-30d40f74acc4	0532e415-d82b-4cc9-9575-3164a62b9134	bdfd1ff5-2859-4958-b531-feeab1782da1	\N	2026-10-09 04:15:01.073+07
0ddac88a-c1ae-44e8-adf7-1382c33f51e3	6af7f3df-e9a9-4a1c-9d27-a13dde5b79fa	2d4d9a69-0fb2-4211-9ef3-df41500a105a	0532e415-d82b-4cc9-9575-3164a62b9134	0a20de20-35d5-49c4-9c35-62e8d30fbc10	\N	2026-10-10 09:44:10.496+07
7bde2300-8817-4671-94e3-b3d0b6f13a02	6af7f3df-e9a9-4a1c-9d27-a13dde5b79fa	3d746b07-b026-4254-ae60-8f7d56e3acb9	0532e415-d82b-4cc9-9575-3164a62b9134	0a20de20-35d5-49c4-9c35-62e8d30fbc10	\N	2026-10-10 09:44:10.496+07
f0e3a27b-75e7-4261-95e7-ba1e84b517db	6af7f3df-e9a9-4a1c-9d27-a13dde5b79fa	69e80495-4aba-40b7-ab83-5aa48578438c	0532e415-d82b-4cc9-9575-3164a62b9134	0a20de20-35d5-49c4-9c35-62e8d30fbc10	\N	2026-10-10 09:44:10.496+07
e5d5242b-4231-4c55-811f-63a1fbe242f6	6af7f3df-e9a9-4a1c-9d27-a13dde5b79fa	c97d2c9f-31e4-432f-bc89-392b4bc41e08	0532e415-d82b-4cc9-9575-3164a62b9134	0a20de20-35d5-49c4-9c35-62e8d30fbc10	\N	2026-10-10 09:44:10.496+07
02d147f0-ebfb-4068-919d-2134bf6f7634	6af7f3df-e9a9-4a1c-9d27-a13dde5b79fa	1c50832b-1f25-4b07-80ec-08f7ca5140d5	0532e415-d82b-4cc9-9575-3164a62b9134	0a20de20-35d5-49c4-9c35-62e8d30fbc10	\N	2026-10-10 09:44:10.496+07
37f6c6a4-6b10-4384-963f-7d741eec7eaa	6af7f3df-e9a9-4a1c-9d27-a13dde5b79fa	fc727ac8-45b2-4bdb-970c-ab43411d9999	0532e415-d82b-4cc9-9575-3164a62b9134	0a20de20-35d5-49c4-9c35-62e8d30fbc10	\N	2026-10-10 09:44:10.496+07
ae266598-a490-485f-b6a0-5328fee8c142	6af7f3df-e9a9-4a1c-9d27-a13dde5b79fa	44ff9f14-2c53-4974-9e80-ed4d891d81a4	0532e415-d82b-4cc9-9575-3164a62b9134	0a20de20-35d5-49c4-9c35-62e8d30fbc10	\N	2026-10-10 09:44:10.496+07
ddf878c5-0640-4646-96ff-6d28002bb17a	6af7f3df-e9a9-4a1c-9d27-a13dde5b79fa	4b9b4a57-7063-4d87-98bc-61417a6be438	0532e415-d82b-4cc9-9575-3164a62b9134	0a20de20-35d5-49c4-9c35-62e8d30fbc10	\N	2026-10-10 09:44:10.496+07
8de60681-b2c5-47b7-9840-2d21961b7e51	5b922fdf-a648-4ec0-a2a4-2e805af9a641	16ca9f4f-4a8a-4a75-884f-152a2bc6aa23	0532e415-d82b-4cc9-9575-3164a62b9134	20417732-6b91-40c5-abf7-da14d6b076fc	\N	2026-10-12 03:37:05.87+07
fca3156c-e605-4198-862a-bbd2182921b7	5b922fdf-a648-4ec0-a2a4-2e805af9a641	fc8e64dd-0a6c-4d03-9735-7b609bafbd5a	0532e415-d82b-4cc9-9575-3164a62b9134	20417732-6b91-40c5-abf7-da14d6b076fc	\N	2026-10-12 03:37:05.87+07
76dbe569-0035-4e92-8623-4df5993fee00	5b922fdf-a648-4ec0-a2a4-2e805af9a641	c95c8848-e995-4605-bd24-b1adaf82336e	0532e415-d82b-4cc9-9575-3164a62b9134	9dd88a8a-cfd0-49c1-9f82-887412f1479d	\N	2026-10-12 04:07:53.976+07
8da9f43f-494e-4781-bab3-2974d9e26f6c	95930f85-8b51-47d8-80b2-27258f51a05b	30e66d50-f8a7-4bcb-b6df-c50ebd0a47e2	0532e415-d82b-4cc9-9575-3164a62b9134	ef361004-64ac-4850-a977-bb40e07667c4	\N	2026-10-12 04:25:16.899+07
2f2351fb-a126-4c8f-8cb6-a8a173a77fca	5b922fdf-a648-4ec0-a2a4-2e805af9a641	02fe37ad-d633-47bc-b000-27ef52323445	0532e415-d82b-4cc9-9575-3164a62b9134	8e6d5708-333f-4571-9ab3-e9f7f07f1af0	\N	2026-10-12 04:40:39.32+07
fedcbbeb-4ffb-405c-b7d8-6444cb3f82ed	f8c13936-c699-48f6-baca-649ef020ace6	1c917e57-b070-4a4c-8b97-6c60b07bea12	0532e415-d82b-4cc9-9575-3164a62b9134	67c01eb6-cf02-4416-bc6e-858ab8f4b74c	\N	2026-10-07 15:15:06.48+07
d9134cd5-94da-4db2-aaaf-63abd2b86f79	f8c13936-c699-48f6-baca-649ef020ace6	ef3b5f2c-c407-40c1-9048-2d0d60327857	0532e415-d82b-4cc9-9575-3164a62b9134	67c01eb6-cf02-4416-bc6e-858ab8f4b74c	\N	2026-10-07 15:15:06.48+07
926a4eca-9e35-4a93-88ae-7142f7e87c3a	f8c13936-c699-48f6-baca-649ef020ace6	d924112d-e190-4f0c-af2d-949f596f2ee7	0532e415-d82b-4cc9-9575-3164a62b9134	67c01eb6-cf02-4416-bc6e-858ab8f4b74c	\N	2026-10-07 15:15:06.48+07
64c7fcf0-b715-4113-bfa0-295ea57f4e45	f8c13936-c699-48f6-baca-649ef020ace6	996e5930-36c6-4d76-890d-26e08419e35f	0532e415-d82b-4cc9-9575-3164a62b9134	67c01eb6-cf02-4416-bc6e-858ab8f4b74c	\N	2026-10-07 15:15:06.48+07
\.


--
-- TOC entry 5299 (class 0 OID 24801)
-- Dependencies: 228
-- Data for Name: seat_type; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.seat_type (id, name, base_price) FROM stdin;
5ddd37ba-17a9-4e23-812a-8545989f913e	SweetBox	10000
22f67c63-bc15-4006-8bd3-0ab86720b908	VIP	60000
b9f40ce8-06cb-4a3b-b033-5929f75ee39e	Standard	40000
\.


--
-- TOC entry 5302 (class 0 OID 24836)
-- Dependencies: 231
-- Data for Name: showtime; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.showtime (id, movie_id, room_id, date, start_time, end_time, format, created_at) FROM stdin;
b79fee4b-0e54-4f59-8c9e-0e8cecf20694	083b7f00-28df-45bb-acfa-b51f806d6d71	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-13	09:30:00	12:02:00	2D	2026-10-12 11:23:57.671435+07
39f70767-8f33-4408-8323-916f76e233d6	33413b36-db50-439e-ba5e-712f2cdcff2c	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-13	09:30:00	12:13:00	2D	2026-10-12 11:23:57.671435+07
939cff1e-3fe2-4f42-a68e-86a880c194df	cda34e19-d0de-4996-9c7a-8e9aacc4753d	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-13	09:30:00	11:26:00	2D	2026-10-12 11:23:57.671435+07
9e0e9e4a-6ebf-4021-af78-9eafe8b3aeed	083b7f00-28df-45bb-acfa-b51f806d6d71	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-13	09:30:00	12:02:00	2D	2026-10-12 11:23:57.671435+07
4912d100-b4dd-45d3-93f2-452c58784f66	33413b36-db50-439e-ba5e-712f2cdcff2c	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-13	09:30:00	12:13:00	2D	2026-10-12 11:23:57.671435+07
9ddfba22-2c38-42e0-ae69-38b4284c48f8	cda34e19-d0de-4996-9c7a-8e9aacc4753d	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-13	09:30:00	11:26:00	2D	2026-10-12 11:23:57.671435+07
6359cabf-0cfb-46ef-945f-21372953cd69	083b7f00-28df-45bb-acfa-b51f806d6d71	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-13	09:30:00	12:02:00	2D	2026-10-12 11:23:57.671435+07
40ff688b-6ffe-46c3-9722-556d924b11a5	33413b36-db50-439e-ba5e-712f2cdcff2c	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-13	09:30:00	12:13:00	2D	2026-10-12 11:23:57.671435+07
6a56ff05-bb28-4977-b1e0-3c12502a455d	cda34e19-d0de-4996-9c7a-8e9aacc4753d	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-13	09:30:00	11:26:00	2D	2026-10-12 11:23:57.671435+07
c9961a5c-5b5f-4845-8a1f-a5ac34d669b1	083b7f00-28df-45bb-acfa-b51f806d6d71	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-13	09:30:00	12:02:00	2D	2026-10-12 11:23:57.671435+07
9adfa724-7b6d-45ad-873b-ba68f8cc6f19	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-13	13:00:00	14:51:00	2D	2026-10-12 11:23:57.671435+07
652e5613-bc5a-4c62-aa3c-3daf16686310	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-13	13:00:00	16:15:00	2D	2026-10-12 11:23:57.671435+07
8a7a0e0d-701e-4a1a-8e98-7791f3583c73	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-13	13:00:00	16:01:00	2D	2026-10-12 11:23:57.671435+07
0fefa73f-4638-4c66-baa9-a468eafdabbc	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-13	13:00:00	14:51:00	2D	2026-10-12 11:23:57.671435+07
2fc25f57-c8aa-4a3e-a9fe-db401b042665	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-13	13:00:00	16:15:00	2D	2026-10-12 11:23:57.671435+07
64d1cb34-c1ea-4adf-8569-60d6da8ed68f	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-13	13:00:00	16:01:00	2D	2026-10-12 11:23:57.671435+07
01871cd4-b14c-436b-8384-1ff2731bf95a	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-13	13:00:00	14:51:00	2D	2026-10-12 11:23:57.671435+07
c134cf6e-e701-48f1-9a74-c8218f606c5e	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-13	13:00:00	16:15:00	2D	2026-10-12 11:23:57.671435+07
7a711e82-a849-4e84-8e4b-28f85cf89386	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-13	13:00:00	16:01:00	2D	2026-10-12 11:23:57.671435+07
d4311643-5b49-4aab-a413-3ef78aaf9eff	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-13	13:00:00	14:51:00	2D	2026-10-12 11:23:57.671435+07
aac2788b-b244-4fc5-8623-6165acbee803	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-13	16:30:00	19:25:00	IMAX	2026-10-12 11:23:57.671435+07
87d3c079-47bf-4c9f-b7ef-6b5733492f6e	816462de-aa8e-41ad-b09f-9f40e5447c45	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-13	16:30:00	19:17:00	IMAX	2026-10-12 11:23:57.671435+07
c606611f-37a8-43ec-a654-38a53cf7e37b	d48306ec-ab59-468e-8ac2-014a7bdba0a3	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-13	16:30:00	18:33:00	IMAX	2026-10-12 11:23:57.671435+07
baded2bb-95f3-4ee6-a33c-02eab33e80bc	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-13	16:30:00	19:25:00	IMAX	2026-10-12 11:23:57.671435+07
93f9ffeb-fab9-409f-9dce-8cacac21a3d4	816462de-aa8e-41ad-b09f-9f40e5447c45	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-13	16:30:00	19:17:00	IMAX	2026-10-12 11:23:57.671435+07
e2779164-d0df-4344-86dd-a51239c54024	d48306ec-ab59-468e-8ac2-014a7bdba0a3	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-13	16:30:00	18:33:00	IMAX	2026-10-12 11:23:57.671435+07
cb1897c1-2d64-4a59-905b-437c5b4f417e	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-13	16:30:00	19:25:00	IMAX	2026-10-12 11:23:57.671435+07
99c4e14f-8e90-46cd-ad79-b97a18db3a43	816462de-aa8e-41ad-b09f-9f40e5447c45	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-13	16:30:00	19:17:00	IMAX	2026-10-12 11:23:57.671435+07
5ebe8bef-adb6-4028-b80d-f9f6f7393f66	d48306ec-ab59-468e-8ac2-014a7bdba0a3	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-13	16:30:00	18:33:00	IMAX	2026-10-12 11:23:57.671435+07
27d3933c-3762-48f9-9605-5a1627c4b1a9	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-13	16:30:00	19:25:00	IMAX	2026-10-12 11:23:57.671435+07
2353731d-36cf-42e5-abed-a095b88e5863	2868e707-bd8e-46d0-82b1-5e6c76974350	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-13	20:00:00	23:30:00	4DX	2026-10-12 11:23:57.671435+07
c0b3e62e-dbf1-4eea-9851-752feede9e18	92fdc560-a622-4815-b002-49b3edfb445e	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-13	20:00:00	22:17:00	4DX	2026-10-12 11:23:57.671435+07
33a4d4a6-c0fc-48e0-911b-7d7c5dc27f6d	e470de61-1c17-4195-88ee-a708a1b53bcf	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-13	20:00:00	22:03:00	4DX	2026-10-12 11:23:57.671435+07
7cbc9e90-0b05-479c-b989-6fa94569b35c	2868e707-bd8e-46d0-82b1-5e6c76974350	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-13	20:00:00	23:30:00	4DX	2026-10-12 11:23:57.671435+07
eefd7253-4d79-4559-8042-cee1c4ccc674	92fdc560-a622-4815-b002-49b3edfb445e	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-13	20:00:00	22:17:00	4DX	2026-10-12 11:23:57.671435+07
f2c70098-468f-4acf-8d8b-d5d82f082de3	e470de61-1c17-4195-88ee-a708a1b53bcf	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-13	20:00:00	22:03:00	4DX	2026-10-12 11:23:57.671435+07
3c21720b-945f-4de1-bac7-83526f8078d8	2868e707-bd8e-46d0-82b1-5e6c76974350	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-13	20:00:00	23:30:00	4DX	2026-10-12 11:23:57.671435+07
f9dd3972-43af-45df-9109-9f4949bdd816	92fdc560-a622-4815-b002-49b3edfb445e	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-13	20:00:00	22:17:00	4DX	2026-10-12 11:23:57.671435+07
5355a016-b175-475c-a13c-86e24cc51881	e470de61-1c17-4195-88ee-a708a1b53bcf	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-13	20:00:00	22:03:00	4DX	2026-10-12 11:23:57.671435+07
68c88269-89fe-43bf-afe1-99c61f407f66	2868e707-bd8e-46d0-82b1-5e6c76974350	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-13	20:00:00	23:30:00	4DX	2026-10-12 11:23:57.671435+07
d7df5c71-aeb2-44e9-bdf6-5e3767140a95	2b78b473-e498-4100-b278-4c3abcf75200	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-14	09:30:00	11:33:00	2D	2026-10-12 11:23:57.671435+07
ac4902ed-5c3f-4d5d-8a64-0f18124bb38a	a3a98f0d-362c-46ae-a190-e6e105d18bc0	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-14	09:30:00	11:58:00	2D	2026-10-12 11:23:57.671435+07
31a2c716-25e5-443a-aaf1-030753a2ff96	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-14	09:30:00	12:08:00	2D	2026-10-12 11:23:57.671435+07
21d0dd30-1d22-4b9d-b4be-4a898773c90d	2b78b473-e498-4100-b278-4c3abcf75200	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-14	09:30:00	11:33:00	2D	2026-10-12 11:23:57.671435+07
4acd3bd3-d6bf-4e49-ac2b-4f6d1e3f1b36	a3a98f0d-362c-46ae-a190-e6e105d18bc0	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-14	09:30:00	11:58:00	2D	2026-10-12 11:23:57.671435+07
73811ac8-0d44-4f9c-90fa-0104caf511a0	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-14	09:30:00	12:08:00	2D	2026-10-12 11:23:57.671435+07
33918b64-b668-4bb9-85e2-257f29463c89	2b78b473-e498-4100-b278-4c3abcf75200	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-14	09:30:00	11:33:00	2D	2026-10-12 11:23:57.671435+07
881e3082-1dbe-4035-bfeb-65fe75eba33a	a3a98f0d-362c-46ae-a190-e6e105d18bc0	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-14	09:30:00	11:58:00	2D	2026-10-12 11:23:57.671435+07
e5a26185-f701-48ba-8391-08f6ee3d58cf	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-14	09:30:00	12:08:00	2D	2026-10-12 11:23:57.671435+07
9a26a12b-d055-412f-b31a-4ecc6c893bde	2b78b473-e498-4100-b278-4c3abcf75200	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-14	09:30:00	11:33:00	2D	2026-10-12 11:23:57.671435+07
54c5cda0-f3e9-416d-ab78-ac27f11ee4be	306a0398-0ba0-4665-93f4-2f72348bc52f	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-14	13:00:00	15:27:00	2D	2026-10-12 11:23:57.671435+07
920c9a3f-de6d-4018-8eb9-dfc243818998	b686decb-715b-4aec-9752-9f0ea7be1ed1	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-14	13:00:00	15:23:00	2D	2026-10-12 11:23:57.671435+07
b3a09c9f-b8d2-46c9-8d55-b32f31472353	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-14	13:00:00	14:55:00	2D	2026-10-12 11:23:57.671435+07
486c7dee-c6e2-4b89-9fbc-6dbeaa419373	306a0398-0ba0-4665-93f4-2f72348bc52f	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-14	13:00:00	15:27:00	2D	2026-10-12 11:23:57.671435+07
67608eb2-25b6-4f73-aee5-a5a15576eaea	b686decb-715b-4aec-9752-9f0ea7be1ed1	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-14	13:00:00	15:23:00	2D	2026-10-12 11:23:57.671435+07
4dc42ef3-4298-4704-adc9-1ff8ff0973e0	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-14	13:00:00	14:55:00	2D	2026-10-12 11:23:57.671435+07
b07f12ed-d6a0-4211-9dbc-96466e39f721	306a0398-0ba0-4665-93f4-2f72348bc52f	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-14	13:00:00	15:27:00	2D	2026-10-12 11:23:57.671435+07
b457c8f1-670a-4e18-9519-31dbc2e7a3a1	b686decb-715b-4aec-9752-9f0ea7be1ed1	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-14	13:00:00	15:23:00	2D	2026-10-12 11:23:57.671435+07
0b2e510a-2a08-4353-bd53-edd46ce7fd82	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-14	13:00:00	14:55:00	2D	2026-10-12 11:23:57.671435+07
7d1a6f3c-456a-4477-977f-d007e8c92175	306a0398-0ba0-4665-93f4-2f72348bc52f	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-14	13:00:00	15:27:00	2D	2026-10-12 11:23:57.671435+07
647ee9d4-e50d-4744-8cc7-5bad9b36608c	32cecd54-f6ce-4281-b441-0a2a1e1ad697	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-14	16:30:00	19:20:00	IMAX	2026-10-12 11:23:57.671435+07
7f98f3dc-57bd-4283-ba5e-466d41077202	c28ed76f-6286-4744-a0c5-237a427f1c8d	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-14	16:30:00	18:40:00	IMAX	2026-10-12 11:23:57.671435+07
a5ace375-8b57-4659-81c5-dd97cb75c351	fb6daf10-29ff-421f-a7e9-6170757f0298	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-14	16:30:00	19:34:00	IMAX	2026-10-12 11:23:57.671435+07
7cb33221-6022-45f6-8501-346df9925f5c	32cecd54-f6ce-4281-b441-0a2a1e1ad697	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-14	16:30:00	19:20:00	IMAX	2026-10-12 11:23:57.671435+07
2a5b5095-76d8-4379-b34d-69aa6cc91e9b	c28ed76f-6286-4744-a0c5-237a427f1c8d	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-14	16:30:00	18:40:00	IMAX	2026-10-12 11:23:57.671435+07
2793c935-274f-4e09-8102-39b8f2dba761	fb6daf10-29ff-421f-a7e9-6170757f0298	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-14	16:30:00	19:34:00	IMAX	2026-10-12 11:23:57.671435+07
3624eaa2-389f-4b7c-a06d-d08c074cba2f	32cecd54-f6ce-4281-b441-0a2a1e1ad697	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-14	16:30:00	19:20:00	IMAX	2026-10-12 11:23:57.671435+07
3250e8dc-c8d4-4290-b00c-a34862ce4ed4	c28ed76f-6286-4744-a0c5-237a427f1c8d	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-14	16:30:00	18:40:00	IMAX	2026-10-12 11:23:57.671435+07
1b654414-da74-409d-b5c1-dd6a144515ac	fb6daf10-29ff-421f-a7e9-6170757f0298	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-14	16:30:00	19:34:00	IMAX	2026-10-12 11:23:57.671435+07
9fa272a9-30ee-4b9b-a71e-eb8160480698	32cecd54-f6ce-4281-b441-0a2a1e1ad697	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-14	16:30:00	19:20:00	IMAX	2026-10-12 11:23:57.671435+07
80b1c7d3-2aab-4302-854d-1b7c43fe4a52	33413b36-db50-439e-ba5e-712f2cdcff2c	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-14	20:00:00	22:43:00	4DX	2026-10-12 11:23:57.671435+07
5be1bd32-e680-41ed-b7e4-a8e8184c82da	cda34e19-d0de-4996-9c7a-8e9aacc4753d	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-14	20:00:00	21:56:00	4DX	2026-10-12 11:23:57.671435+07
ce72ccad-7eee-49a3-bac2-902a93c8dc6c	083b7f00-28df-45bb-acfa-b51f806d6d71	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-14	20:00:00	22:32:00	4DX	2026-10-12 11:23:57.671435+07
c45b108c-34eb-4761-b827-d57dc397eb14	33413b36-db50-439e-ba5e-712f2cdcff2c	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-14	20:00:00	22:43:00	4DX	2026-10-12 11:23:57.671435+07
739db41a-f4f8-45cc-8d63-2c4c9265e0aa	cda34e19-d0de-4996-9c7a-8e9aacc4753d	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-14	20:00:00	21:56:00	4DX	2026-10-12 11:23:57.671435+07
10ff3add-c883-4c30-9711-5c4197f24e68	083b7f00-28df-45bb-acfa-b51f806d6d71	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-14	20:00:00	22:32:00	4DX	2026-10-12 11:23:57.671435+07
7ee48ef8-1fee-4684-919c-9872eaff7982	33413b36-db50-439e-ba5e-712f2cdcff2c	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-14	20:00:00	22:43:00	4DX	2026-10-12 11:23:57.671435+07
ebb25cea-0c44-4d8a-844b-eea03f95f03c	cda34e19-d0de-4996-9c7a-8e9aacc4753d	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-14	20:00:00	21:56:00	4DX	2026-10-12 11:23:57.671435+07
87acea88-1ede-4e7a-9bc1-d116d68a809c	083b7f00-28df-45bb-acfa-b51f806d6d71	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-14	20:00:00	22:32:00	4DX	2026-10-12 11:23:57.671435+07
1b6052cc-bfd6-4207-a0f0-887d896402de	33413b36-db50-439e-ba5e-712f2cdcff2c	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-14	20:00:00	22:43:00	4DX	2026-10-12 11:23:57.671435+07
22fe566a-d2b9-4912-8a36-eec7530506f1	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-15	09:30:00	12:45:00	2D	2026-10-12 11:23:57.671435+07
1142d472-87e2-4809-ac22-a0b5dad69b09	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-15	09:30:00	12:31:00	2D	2026-10-12 11:23:57.671435+07
5f8fb868-92d5-4c93-bfc5-657ecf502f43	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-15	09:30:00	11:21:00	2D	2026-10-12 11:23:57.671435+07
e6f2f010-0a44-4aad-8e6c-2ddd91d676cd	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-15	09:30:00	12:45:00	2D	2026-10-12 11:23:57.671435+07
ce35dc8d-ef83-4e25-b9f2-ca5d7dee92af	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-15	09:30:00	12:31:00	2D	2026-10-12 11:23:57.671435+07
17d6198f-89e7-4840-b741-017530895b22	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-15	09:30:00	11:21:00	2D	2026-10-12 11:23:57.671435+07
333b2fae-1b7c-4933-860f-6c9cdfabb6cd	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-15	09:30:00	12:45:00	2D	2026-10-12 11:23:57.671435+07
bb59fcd4-d2f3-4c1a-bf55-d46483db2d6c	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-15	09:30:00	12:31:00	2D	2026-10-12 11:23:57.671435+07
065cccc2-1ee4-4b50-a868-0f8e3aade322	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-15	09:30:00	11:21:00	2D	2026-10-12 11:23:57.671435+07
8fe7302b-fd80-4f7f-9a5f-c5ebbfb9aced	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-15	09:30:00	12:45:00	2D	2026-10-12 11:23:57.671435+07
f76ca0f6-0932-43c6-a6a3-df826d47e3d4	816462de-aa8e-41ad-b09f-9f40e5447c45	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-15	13:00:00	15:47:00	2D	2026-10-12 11:23:57.671435+07
970cb4c4-0d8d-482c-a393-d0746114cbb5	d48306ec-ab59-468e-8ac2-014a7bdba0a3	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-15	13:00:00	15:03:00	2D	2026-10-12 11:23:57.671435+07
7543a109-f497-4a47-9bb9-a49236949f5e	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-15	13:00:00	15:55:00	2D	2026-10-12 11:23:57.671435+07
9478a35b-95bd-4210-967f-07a7a6397182	816462de-aa8e-41ad-b09f-9f40e5447c45	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-15	13:00:00	15:47:00	2D	2026-10-12 11:23:57.671435+07
2fc7123f-4ff4-455f-b739-8cf48ac6bd86	d48306ec-ab59-468e-8ac2-014a7bdba0a3	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-15	13:00:00	15:03:00	2D	2026-10-12 11:23:57.671435+07
f5b27b39-a95b-4aaa-aaec-3b23c122707b	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-15	13:00:00	15:55:00	2D	2026-10-12 11:23:57.671435+07
43c6e848-5c8d-4df9-9e43-58cc090df6ea	816462de-aa8e-41ad-b09f-9f40e5447c45	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-15	13:00:00	15:47:00	2D	2026-10-12 11:23:57.671435+07
9d1ee67f-e402-4936-b104-978f56b313b2	d48306ec-ab59-468e-8ac2-014a7bdba0a3	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-15	13:00:00	15:03:00	2D	2026-10-12 11:23:57.671435+07
1d66a81d-fd64-4417-afa4-a3317649bf3e	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-15	13:00:00	15:55:00	2D	2026-10-12 11:23:57.671435+07
8a353607-72f7-4bb6-ba80-554e4eb84987	816462de-aa8e-41ad-b09f-9f40e5447c45	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-15	13:00:00	15:47:00	2D	2026-10-12 11:23:57.671435+07
414e8d32-4d44-4fef-81bc-9d567ad27694	92fdc560-a622-4815-b002-49b3edfb445e	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-15	16:30:00	18:47:00	IMAX	2026-10-12 11:23:57.671435+07
1c1b612c-c384-40c3-b68d-2d29a3ffda87	e470de61-1c17-4195-88ee-a708a1b53bcf	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-15	16:30:00	18:33:00	IMAX	2026-10-12 11:23:57.671435+07
65de89e6-56ff-414d-91bb-65fd63037adc	2868e707-bd8e-46d0-82b1-5e6c76974350	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-15	16:30:00	20:00:00	IMAX	2026-10-12 11:23:57.671435+07
58366981-c42b-4eb5-b9b6-67c5ad9fd503	92fdc560-a622-4815-b002-49b3edfb445e	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-15	16:30:00	18:47:00	IMAX	2026-10-12 11:23:57.671435+07
88c835cd-cb86-42c1-9e8e-bae20e3e986e	e470de61-1c17-4195-88ee-a708a1b53bcf	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-15	16:30:00	18:33:00	IMAX	2026-10-12 11:23:57.671435+07
fd45494f-037e-42e0-8285-de940fa15a9d	2868e707-bd8e-46d0-82b1-5e6c76974350	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-15	16:30:00	20:00:00	IMAX	2026-10-12 11:23:57.671435+07
0b3f5ba0-d74c-4138-91f6-d67f53082072	92fdc560-a622-4815-b002-49b3edfb445e	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-15	16:30:00	18:47:00	IMAX	2026-10-12 11:23:57.671435+07
f51d7b85-d262-4152-9d6f-df96ab07bd8b	e470de61-1c17-4195-88ee-a708a1b53bcf	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-15	16:30:00	18:33:00	IMAX	2026-10-12 11:23:57.671435+07
d31bba84-5a33-48a3-84fe-cc60e3546b3b	2868e707-bd8e-46d0-82b1-5e6c76974350	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-15	16:30:00	20:00:00	IMAX	2026-10-12 11:23:57.671435+07
b1371cd8-dc81-4933-a423-17646a7f0852	92fdc560-a622-4815-b002-49b3edfb445e	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-15	16:30:00	18:47:00	IMAX	2026-10-12 11:23:57.671435+07
a715e891-f5d2-40f1-b261-45b6cf7f8468	a3a98f0d-362c-46ae-a190-e6e105d18bc0	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-15	20:00:00	22:28:00	4DX	2026-10-12 11:23:57.671435+07
6d31a24d-4f05-440b-b3f5-e00616bf51a5	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-15	20:00:00	22:38:00	4DX	2026-10-12 11:23:57.671435+07
3fe908c6-eca6-4228-be50-6fe9218a4d42	2b78b473-e498-4100-b278-4c3abcf75200	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-15	20:00:00	22:03:00	4DX	2026-10-12 11:23:57.671435+07
4c89c5bd-362d-4acf-a4d6-9963f7ec8561	a3a98f0d-362c-46ae-a190-e6e105d18bc0	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-15	20:00:00	22:28:00	4DX	2026-10-12 11:23:57.671435+07
92f3c262-13e9-4547-9b61-db1a795f2a04	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-15	20:00:00	22:38:00	4DX	2026-10-12 11:23:57.671435+07
05f161d5-9518-4c00-9599-03f913250cc4	2b78b473-e498-4100-b278-4c3abcf75200	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-15	20:00:00	22:03:00	4DX	2026-10-12 11:23:57.671435+07
bf5175be-70c2-4138-839d-b35f0346ed3a	a3a98f0d-362c-46ae-a190-e6e105d18bc0	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-15	20:00:00	22:28:00	4DX	2026-10-12 11:23:57.671435+07
44bbd845-f722-453e-a065-ee8265984dcb	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-15	20:00:00	22:38:00	4DX	2026-10-12 11:23:57.671435+07
5fcc42fd-c9c4-4996-8154-99b428f329b9	2b78b473-e498-4100-b278-4c3abcf75200	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-15	20:00:00	22:03:00	4DX	2026-10-12 11:23:57.671435+07
0228be1d-c330-4276-b6e8-5e5fd2f3fc17	a3a98f0d-362c-46ae-a190-e6e105d18bc0	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-15	20:00:00	22:28:00	4DX	2026-10-12 11:23:57.671435+07
86a7b175-1f1e-4a35-ba42-6f4b246a08bd	b686decb-715b-4aec-9752-9f0ea7be1ed1	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-16	09:30:00	11:53:00	2D	2026-10-12 11:23:57.671435+07
d5268e85-ac0b-4eb2-8d9c-6f920399da4b	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-16	09:30:00	11:25:00	2D	2026-10-12 11:23:57.671435+07
dcb69560-6788-4887-b30b-67d0a8fdfbd8	306a0398-0ba0-4665-93f4-2f72348bc52f	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-16	09:30:00	11:57:00	2D	2026-10-12 11:23:57.671435+07
1057a3b6-3ff5-4377-90d6-14eb9386ca4c	b686decb-715b-4aec-9752-9f0ea7be1ed1	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-16	09:30:00	11:53:00	2D	2026-10-12 11:23:57.671435+07
1faca9a1-1df3-40a5-a6fa-2e2f9e0b94d5	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-16	09:30:00	11:25:00	2D	2026-10-12 11:23:57.671435+07
426dd44a-0dde-4d23-a50a-9e0f353f89b7	306a0398-0ba0-4665-93f4-2f72348bc52f	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-16	09:30:00	11:57:00	2D	2026-10-12 11:23:57.671435+07
1b853a4c-2e01-41aa-b8b3-b1685e1e08fa	b686decb-715b-4aec-9752-9f0ea7be1ed1	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-16	09:30:00	11:53:00	2D	2026-10-12 11:23:57.671435+07
0165e24c-52ce-45c5-8c77-36166bb7ec0d	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-16	09:30:00	11:25:00	2D	2026-10-12 11:23:57.671435+07
7b555037-abfe-4bba-b9d7-c895a8458e70	306a0398-0ba0-4665-93f4-2f72348bc52f	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-16	09:30:00	11:57:00	2D	2026-10-12 11:23:57.671435+07
f5b9518f-99e0-47f0-8400-d21d6e75bb56	b686decb-715b-4aec-9752-9f0ea7be1ed1	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-16	09:30:00	11:53:00	2D	2026-10-12 11:23:57.671435+07
9d028f34-3244-4290-9778-793fd0c16d40	c28ed76f-6286-4744-a0c5-237a427f1c8d	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-16	13:00:00	15:10:00	2D	2026-10-12 11:23:57.671435+07
ca4edc66-5614-4f21-b10e-25d95052ade0	fb6daf10-29ff-421f-a7e9-6170757f0298	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-16	13:00:00	16:04:00	2D	2026-10-12 11:23:57.671435+07
f8d9ab7e-416f-466d-9642-5770976e1e97	32cecd54-f6ce-4281-b441-0a2a1e1ad697	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-16	13:00:00	15:50:00	2D	2026-10-12 11:23:57.671435+07
5d640c6d-6a5b-45ea-a1a0-692c71b8fb54	c28ed76f-6286-4744-a0c5-237a427f1c8d	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-16	13:00:00	15:10:00	2D	2026-10-12 11:23:57.671435+07
dab61555-77cf-4096-af9e-ef302f89a259	fb6daf10-29ff-421f-a7e9-6170757f0298	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-16	13:00:00	16:04:00	2D	2026-10-12 11:23:57.671435+07
cdc3e315-9e19-4712-9e5d-f98dbb49f8b5	32cecd54-f6ce-4281-b441-0a2a1e1ad697	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-16	13:00:00	15:50:00	2D	2026-10-12 11:23:57.671435+07
44207043-8312-4541-9a59-3f59443359ad	c28ed76f-6286-4744-a0c5-237a427f1c8d	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-16	13:00:00	15:10:00	2D	2026-10-12 11:23:57.671435+07
c449bbfe-5c0c-4c2f-8d17-2da5044498f8	fb6daf10-29ff-421f-a7e9-6170757f0298	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-16	13:00:00	16:04:00	2D	2026-10-12 11:23:57.671435+07
32c95fbf-9ff8-4ade-9a16-b9c5280d960d	32cecd54-f6ce-4281-b441-0a2a1e1ad697	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-16	13:00:00	15:50:00	2D	2026-10-12 11:23:57.671435+07
b9bbd52b-9319-4d12-acbc-b593e5743bec	c28ed76f-6286-4744-a0c5-237a427f1c8d	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-16	13:00:00	15:10:00	2D	2026-10-12 11:23:57.671435+07
238a99b1-2cdb-4942-888c-f713dfda625c	cda34e19-d0de-4996-9c7a-8e9aacc4753d	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-16	16:30:00	18:26:00	IMAX	2026-10-12 11:23:57.671435+07
96d9dd89-83ea-453b-87a7-3e9e06c8baeb	083b7f00-28df-45bb-acfa-b51f806d6d71	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-16	16:30:00	19:02:00	IMAX	2026-10-12 11:23:57.671435+07
d804c2e4-869f-4353-9287-6bbdbab1d82d	33413b36-db50-439e-ba5e-712f2cdcff2c	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-16	16:30:00	19:13:00	IMAX	2026-10-12 11:23:57.671435+07
4b408c71-1881-45b1-b4cc-dead8270c1df	cda34e19-d0de-4996-9c7a-8e9aacc4753d	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-16	16:30:00	18:26:00	IMAX	2026-10-12 11:23:57.671435+07
07665a2d-3004-4776-8ac7-3d50ce60993c	083b7f00-28df-45bb-acfa-b51f806d6d71	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-16	16:30:00	19:02:00	IMAX	2026-10-12 11:23:57.671435+07
8b599cff-5380-4c6b-8f18-0967c98a77c0	33413b36-db50-439e-ba5e-712f2cdcff2c	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-16	16:30:00	19:13:00	IMAX	2026-10-12 11:23:57.671435+07
5c5de1f7-f850-4423-b550-2f301c5e88ca	cda34e19-d0de-4996-9c7a-8e9aacc4753d	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-16	16:30:00	18:26:00	IMAX	2026-10-12 11:23:57.671435+07
e5d1e58d-3c4e-49a7-b7bf-99d28d8eadc9	083b7f00-28df-45bb-acfa-b51f806d6d71	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-16	16:30:00	19:02:00	IMAX	2026-10-12 11:23:57.671435+07
92a4128b-76ee-4632-9ae1-b03b3a293d21	33413b36-db50-439e-ba5e-712f2cdcff2c	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-16	16:30:00	19:13:00	IMAX	2026-10-12 11:23:57.671435+07
c2145cd1-933b-4bd2-be6f-7a6fc3cf2e6f	cda34e19-d0de-4996-9c7a-8e9aacc4753d	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-16	16:30:00	18:26:00	IMAX	2026-10-12 11:23:57.671435+07
66014b9e-a427-476b-b30c-91ddaf80c6bf	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-16	20:00:00	23:01:00	4DX	2026-10-12 11:23:57.671435+07
4c5c05b2-bec9-4b8f-848c-985ce8d55e1a	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-16	20:00:00	21:51:00	4DX	2026-10-12 11:23:57.671435+07
44bd21f4-7d88-40c9-911d-8bc8117ecc83	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-16	20:00:00	23:15:00	4DX	2026-10-12 11:23:57.671435+07
11f9996e-a2a2-4790-a2c2-176b5c341fde	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-16	20:00:00	23:01:00	4DX	2026-10-12 11:23:57.671435+07
e294994d-314f-4e36-868e-53f2a5a33409	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-16	20:00:00	21:51:00	4DX	2026-10-12 11:23:57.671435+07
7e77d61f-1d5f-426c-9623-ba0b8fb5eeec	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-16	20:00:00	23:15:00	4DX	2026-10-12 11:23:57.671435+07
36956491-f4bf-41a1-9285-5d8ced25fb88	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-16	20:00:00	23:01:00	4DX	2026-10-12 11:23:57.671435+07
c762c3e8-f149-4c2a-a45c-d47076e54572	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-16	20:00:00	21:51:00	4DX	2026-10-12 11:23:57.671435+07
1f3aa86b-92fd-4048-8e5b-c8e2d6d9ceb2	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-16	20:00:00	23:15:00	4DX	2026-10-12 11:23:57.671435+07
e063e7a2-341a-4158-bc12-f0498e1e42bd	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-16	20:00:00	23:01:00	4DX	2026-10-12 11:23:57.671435+07
99a5edda-1aca-4549-b6a0-1c21d605e55a	d48306ec-ab59-468e-8ac2-014a7bdba0a3	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-17	09:30:00	11:33:00	2D	2026-10-12 11:23:57.671435+07
943de166-9b7d-46bd-a87a-2787298ff92a	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-17	09:30:00	12:25:00	2D	2026-10-12 11:23:57.671435+07
ec6c51f3-d963-4dac-a765-4ba17169bec0	816462de-aa8e-41ad-b09f-9f40e5447c45	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-17	09:30:00	12:17:00	2D	2026-10-12 11:23:57.671435+07
663ce64e-869f-449a-a997-ecf2875bacc6	d48306ec-ab59-468e-8ac2-014a7bdba0a3	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-17	09:30:00	11:33:00	2D	2026-10-12 11:23:57.671435+07
d1daf318-9597-4c1a-9f3b-97cc2b332a7d	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-17	09:30:00	12:25:00	2D	2026-10-12 11:23:57.671435+07
7a2d0b27-23ba-4809-ad29-865e795732f4	816462de-aa8e-41ad-b09f-9f40e5447c45	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-17	09:30:00	12:17:00	2D	2026-10-12 11:23:57.671435+07
22c5d068-af44-43a4-a881-76716e87a47b	d48306ec-ab59-468e-8ac2-014a7bdba0a3	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-17	09:30:00	11:33:00	2D	2026-10-12 11:23:57.671435+07
e6dfb4ac-bacf-4e1b-b556-e1c82fb13202	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-17	09:30:00	12:25:00	2D	2026-10-12 11:23:57.671435+07
d69a2b89-a1c6-4d72-a019-e7b1700e2fa0	816462de-aa8e-41ad-b09f-9f40e5447c45	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-17	09:30:00	12:17:00	2D	2026-10-12 11:23:57.671435+07
2034c3fd-1a93-4d27-a723-cd246619cc06	d48306ec-ab59-468e-8ac2-014a7bdba0a3	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-17	09:30:00	11:33:00	2D	2026-10-12 11:23:57.671435+07
d041b921-45ff-476b-96d3-892b47459b07	e470de61-1c17-4195-88ee-a708a1b53bcf	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-17	13:00:00	15:03:00	2D	2026-10-12 11:23:57.671435+07
c984cb96-967e-4af3-b739-a5ed6ded3e03	2868e707-bd8e-46d0-82b1-5e6c76974350	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-17	13:00:00	16:30:00	2D	2026-10-12 11:23:57.671435+07
531acc46-8d61-4d95-b2db-4c99cf803149	92fdc560-a622-4815-b002-49b3edfb445e	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-17	13:00:00	15:17:00	2D	2026-10-12 11:23:57.671435+07
d19fa427-d741-495e-b190-f0649fb7d56a	e470de61-1c17-4195-88ee-a708a1b53bcf	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-17	13:00:00	15:03:00	2D	2026-10-12 11:23:57.671435+07
e91a7629-2038-4dfd-877f-0e0f0b5b87b1	2868e707-bd8e-46d0-82b1-5e6c76974350	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-17	13:00:00	16:30:00	2D	2026-10-12 11:23:57.671435+07
d3951151-91bb-4758-8780-e1090953fd4d	92fdc560-a622-4815-b002-49b3edfb445e	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-17	13:00:00	15:17:00	2D	2026-10-12 11:23:57.671435+07
00f9a6a7-8ddb-4d80-a810-b90592145bbb	e470de61-1c17-4195-88ee-a708a1b53bcf	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-17	13:00:00	15:03:00	2D	2026-10-12 11:23:57.671435+07
dd48e7a5-7310-4553-b840-dba384036786	2868e707-bd8e-46d0-82b1-5e6c76974350	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-17	13:00:00	16:30:00	2D	2026-10-12 11:23:57.671435+07
609a93db-9770-4c00-917c-252200e3f8e4	92fdc560-a622-4815-b002-49b3edfb445e	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-17	13:00:00	15:17:00	2D	2026-10-12 11:23:57.671435+07
b12ab046-1a0a-47ca-9633-8dddbdb9c7e9	e470de61-1c17-4195-88ee-a708a1b53bcf	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-17	13:00:00	15:03:00	2D	2026-10-12 11:23:57.671435+07
9ebf334d-c541-46bf-a0ba-6074dc8033c4	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-17	16:30:00	19:08:00	IMAX	2026-10-12 11:23:57.671435+07
5c447220-5507-424a-be16-6c195a46a46f	2b78b473-e498-4100-b278-4c3abcf75200	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-17	16:30:00	18:33:00	IMAX	2026-10-12 11:23:57.671435+07
691c703f-d488-44dd-be84-250250d15c94	a3a98f0d-362c-46ae-a190-e6e105d18bc0	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-17	16:30:00	18:58:00	IMAX	2026-10-12 11:23:57.671435+07
4353dc5b-724f-4ed9-b97b-1435fc71ea7c	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-17	16:30:00	19:08:00	IMAX	2026-10-12 11:23:57.671435+07
4e1074c0-bb0b-4b43-bbcf-2084ee1155bb	2b78b473-e498-4100-b278-4c3abcf75200	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-17	16:30:00	18:33:00	IMAX	2026-10-12 11:23:57.671435+07
91f59aa3-2095-490a-bc51-fde7b912d31b	a3a98f0d-362c-46ae-a190-e6e105d18bc0	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-17	16:30:00	18:58:00	IMAX	2026-10-12 11:23:57.671435+07
bac63e24-8ef8-4a81-87d6-78ca3b96414c	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-17	16:30:00	19:08:00	IMAX	2026-10-12 11:23:57.671435+07
12297371-2fa4-4090-a793-792cd2f91310	2b78b473-e498-4100-b278-4c3abcf75200	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-17	16:30:00	18:33:00	IMAX	2026-10-12 11:23:57.671435+07
72ac650a-ee94-4d19-8801-62c6d696207d	a3a98f0d-362c-46ae-a190-e6e105d18bc0	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-17	16:30:00	18:58:00	IMAX	2026-10-12 11:23:57.671435+07
989aa572-8089-4964-84c2-d1a4392f4f32	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-17	16:30:00	19:08:00	IMAX	2026-10-12 11:23:57.671435+07
ce228490-5298-45ba-96f1-2279576ecc6b	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-17	20:00:00	21:55:00	4DX	2026-10-12 11:23:57.671435+07
a8ca8bf2-04f5-412e-89c3-47b8f3c36026	306a0398-0ba0-4665-93f4-2f72348bc52f	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-17	20:00:00	22:27:00	4DX	2026-10-12 11:23:57.671435+07
1b73bfc5-838e-482c-a900-ba018f978d09	b686decb-715b-4aec-9752-9f0ea7be1ed1	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-17	20:00:00	22:23:00	4DX	2026-10-12 11:23:57.671435+07
e20462ac-555b-4081-a2dc-a77c2a080b65	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-17	20:00:00	21:55:00	4DX	2026-10-12 11:23:57.671435+07
2f44b82a-5d58-4498-a57f-4bc80cd933de	306a0398-0ba0-4665-93f4-2f72348bc52f	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-17	20:00:00	22:27:00	4DX	2026-10-12 11:23:57.671435+07
c50e0ce9-2829-4948-81ba-59e1c6eabfa2	b686decb-715b-4aec-9752-9f0ea7be1ed1	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-17	20:00:00	22:23:00	4DX	2026-10-12 11:23:57.671435+07
a813b7da-4cd7-4f8f-af85-52dfe5102c0d	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-17	20:00:00	21:55:00	4DX	2026-10-12 11:23:57.671435+07
d0cb9353-2b21-4acf-bda9-b6ece36a0774	306a0398-0ba0-4665-93f4-2f72348bc52f	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-17	20:00:00	22:27:00	4DX	2026-10-12 11:23:57.671435+07
415c4597-f4ef-4222-8686-5ece9a597f8a	b686decb-715b-4aec-9752-9f0ea7be1ed1	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-17	20:00:00	22:23:00	4DX	2026-10-12 11:23:57.671435+07
0a47d7b3-f1c6-42a1-ab33-aa90375fd2ea	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-17	20:00:00	21:55:00	4DX	2026-10-12 11:23:57.671435+07
8538e2fd-b023-457f-bb4b-106a83ee993c	fb6daf10-29ff-421f-a7e9-6170757f0298	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-18	09:30:00	12:34:00	2D	2026-10-12 11:23:57.671435+07
a4e5860b-343e-433a-b9b4-68bde9ad177a	32cecd54-f6ce-4281-b441-0a2a1e1ad697	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-18	09:30:00	12:20:00	2D	2026-10-12 11:23:57.671435+07
32273a9f-7a24-4caa-93c6-67a1f59d7f1a	c28ed76f-6286-4744-a0c5-237a427f1c8d	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-18	09:30:00	11:40:00	2D	2026-10-12 11:23:57.671435+07
c49fb872-ae73-4f72-83d5-ab7005461f38	fb6daf10-29ff-421f-a7e9-6170757f0298	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-18	09:30:00	12:34:00	2D	2026-10-12 11:23:57.671435+07
6ebd0079-88a3-4639-b1bc-3224c6119a2a	32cecd54-f6ce-4281-b441-0a2a1e1ad697	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-18	09:30:00	12:20:00	2D	2026-10-12 11:23:57.671435+07
82983a9f-ae82-4490-9e59-9637232ac946	c28ed76f-6286-4744-a0c5-237a427f1c8d	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-18	09:30:00	11:40:00	2D	2026-10-12 11:23:57.671435+07
c757e11e-d9c3-4f77-a757-724c82fed489	fb6daf10-29ff-421f-a7e9-6170757f0298	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-18	09:30:00	12:34:00	2D	2026-10-12 11:23:57.671435+07
84ccc10e-3502-42b1-a3f1-97ac1503a6a5	32cecd54-f6ce-4281-b441-0a2a1e1ad697	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-18	09:30:00	12:20:00	2D	2026-10-12 11:23:57.671435+07
448aa2e6-0c9b-40f4-b26c-09dd9c7e637f	c28ed76f-6286-4744-a0c5-237a427f1c8d	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-18	09:30:00	11:40:00	2D	2026-10-12 11:23:57.671435+07
bdcde4f5-a3ca-4942-98f6-9a60eeb3f7e8	fb6daf10-29ff-421f-a7e9-6170757f0298	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-18	09:30:00	12:34:00	2D	2026-10-12 11:23:57.671435+07
e4b54ed8-84b7-4966-a388-70d31b430f70	083b7f00-28df-45bb-acfa-b51f806d6d71	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-18	13:00:00	15:32:00	2D	2026-10-12 11:23:57.671435+07
d07f9f28-d4f6-4383-b369-a7fd51fc5895	33413b36-db50-439e-ba5e-712f2cdcff2c	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-18	13:00:00	15:43:00	2D	2026-10-12 11:23:57.671435+07
e9c583f7-1163-4abf-986e-021cf5ff327e	cda34e19-d0de-4996-9c7a-8e9aacc4753d	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-18	13:00:00	14:56:00	2D	2026-10-12 11:23:57.671435+07
d90ee038-688e-46b2-a9e8-d01cf73b5204	083b7f00-28df-45bb-acfa-b51f806d6d71	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-18	13:00:00	15:32:00	2D	2026-10-12 11:23:57.671435+07
eeedcebd-c14c-4c01-934f-681a1ec26867	33413b36-db50-439e-ba5e-712f2cdcff2c	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-18	13:00:00	15:43:00	2D	2026-10-12 11:23:57.671435+07
338ea2f0-2b99-4146-9157-90a3fb3a501f	cda34e19-d0de-4996-9c7a-8e9aacc4753d	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-18	13:00:00	14:56:00	2D	2026-10-12 11:23:57.671435+07
0ae50731-d1b0-47b2-8847-8ea04724fb6d	083b7f00-28df-45bb-acfa-b51f806d6d71	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-18	13:00:00	15:32:00	2D	2026-10-12 11:23:57.671435+07
fa380091-8db3-4a52-a369-c4cf3861bba8	33413b36-db50-439e-ba5e-712f2cdcff2c	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-18	13:00:00	15:43:00	2D	2026-10-12 11:23:57.671435+07
8a96093b-5e55-4a81-a40c-7f300f5f3e2a	cda34e19-d0de-4996-9c7a-8e9aacc4753d	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-18	13:00:00	14:56:00	2D	2026-10-12 11:23:57.671435+07
a3069acc-f417-4a81-b8cc-9c795d2f1c21	083b7f00-28df-45bb-acfa-b51f806d6d71	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-18	13:00:00	15:32:00	2D	2026-10-12 11:23:57.671435+07
bc4c5f11-b830-4bb1-9f30-6b85ed444fdd	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-18	16:30:00	18:21:00	IMAX	2026-10-12 11:23:57.671435+07
0299bd8f-776e-4047-a308-48ed5d37374e	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-18	16:30:00	19:45:00	IMAX	2026-10-12 11:23:57.671435+07
4252983d-3a6f-4ff6-9513-82c7156042ba	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-18	16:30:00	19:31:00	IMAX	2026-10-12 11:23:57.671435+07
63e34a56-5f3a-4a94-9596-c2fd20d0c1d3	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-18	16:30:00	18:21:00	IMAX	2026-10-12 11:23:57.671435+07
2a1b5c5d-041f-438c-91f7-076d6c0d55fb	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-18	16:30:00	19:45:00	IMAX	2026-10-12 11:23:57.671435+07
ff9e1e0f-aa7b-450f-bc2c-af525cd3b60c	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-18	16:30:00	19:31:00	IMAX	2026-10-12 11:23:57.671435+07
6ad15d66-b627-4913-9aab-e4deb8047181	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-18	16:30:00	18:21:00	IMAX	2026-10-12 11:23:57.671435+07
6be3fc12-7256-4fba-9242-f41d2185fd0f	3b4c61fe-97b4-4e4a-9908-fe7b6db1ed5f	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-18	16:30:00	19:45:00	IMAX	2026-10-12 11:23:57.671435+07
f720d6a0-a13e-4816-92ef-22621caab97e	cf4c4a2d-c533-401b-9ed0-da113b0f0afd	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-18	16:30:00	19:31:00	IMAX	2026-10-12 11:23:57.671435+07
28c266fe-db74-4809-9cfb-d31766244e8b	0b964f0e-0e45-4e1f-a3b6-ee034b9c599c	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-18	16:30:00	18:21:00	IMAX	2026-10-12 11:23:57.671435+07
117b4ac2-6059-44e1-8d13-1a39c1a5b4b8	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-18	20:00:00	22:55:00	4DX	2026-10-12 11:23:57.671435+07
8aa96428-a71b-4a72-a780-b3f58c66ab76	816462de-aa8e-41ad-b09f-9f40e5447c45	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-18	20:00:00	22:47:00	4DX	2026-10-12 11:23:57.671435+07
51995f68-b51c-498c-bcd1-7da8b787c0f7	d48306ec-ab59-468e-8ac2-014a7bdba0a3	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-18	20:00:00	22:03:00	4DX	2026-10-12 11:23:57.671435+07
dd0b14b1-af90-4c8e-8852-7d74ef8e73ff	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-18	20:00:00	22:55:00	4DX	2026-10-12 11:23:57.671435+07
8a12f965-3375-4a72-8198-bad68e509dbd	816462de-aa8e-41ad-b09f-9f40e5447c45	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-18	20:00:00	22:47:00	4DX	2026-10-12 11:23:57.671435+07
ec141bf5-c231-4444-b3e5-9b8fc177bcdc	d48306ec-ab59-468e-8ac2-014a7bdba0a3	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-18	20:00:00	22:03:00	4DX	2026-10-12 11:23:57.671435+07
f12182e4-0bb8-4c08-9d5b-c8aa920d7ddb	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-18	20:00:00	22:55:00	4DX	2026-10-12 11:23:57.671435+07
6e4c0417-430a-4657-b5ea-14baf3f1a332	816462de-aa8e-41ad-b09f-9f40e5447c45	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-18	20:00:00	22:47:00	4DX	2026-10-12 11:23:57.671435+07
3f5541d1-5071-4e5e-b2c9-fe26fee7f6e8	d48306ec-ab59-468e-8ac2-014a7bdba0a3	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-18	20:00:00	22:03:00	4DX	2026-10-12 11:23:57.671435+07
ee30a943-b39f-477a-bb69-d4a11da55326	1b7812e1-78ee-4d6a-abfe-7f5ff1bfb7b7	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-18	20:00:00	22:55:00	4DX	2026-10-12 11:23:57.671435+07
544b50c1-0f18-43d3-92a0-82d05dc5c5c3	2868e707-bd8e-46d0-82b1-5e6c76974350	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-19	09:30:00	13:00:00	2D	2026-10-12 11:23:57.671435+07
a57b795f-f909-4997-a1cc-82f2531ee617	92fdc560-a622-4815-b002-49b3edfb445e	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-19	09:30:00	11:47:00	2D	2026-10-12 11:23:57.671435+07
215e423e-0b14-46b5-a03b-eb2ef77aa477	e470de61-1c17-4195-88ee-a708a1b53bcf	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-19	09:30:00	11:33:00	2D	2026-10-12 11:23:57.671435+07
a93a6b38-7359-4282-b013-fe1b7fddb887	2868e707-bd8e-46d0-82b1-5e6c76974350	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-19	09:30:00	13:00:00	2D	2026-10-12 11:23:57.671435+07
e1ea3310-25a2-437e-ad0a-80ea8d477cb6	92fdc560-a622-4815-b002-49b3edfb445e	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-19	09:30:00	11:47:00	2D	2026-10-12 11:23:57.671435+07
63939f97-c850-4abf-9e5b-621065b6b235	e470de61-1c17-4195-88ee-a708a1b53bcf	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-19	09:30:00	11:33:00	2D	2026-10-12 11:23:57.671435+07
3e48b051-4a8b-442d-9519-5f29b9d8e740	2868e707-bd8e-46d0-82b1-5e6c76974350	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-19	09:30:00	13:00:00	2D	2026-10-12 11:23:57.671435+07
a86c3967-1702-48df-b148-595a3ce13dc4	92fdc560-a622-4815-b002-49b3edfb445e	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-19	09:30:00	11:47:00	2D	2026-10-12 11:23:57.671435+07
d0b0ef9e-72d4-4907-a9fc-c159ae792f16	e470de61-1c17-4195-88ee-a708a1b53bcf	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-19	09:30:00	11:33:00	2D	2026-10-12 11:23:57.671435+07
539e9881-e4fc-47c0-804f-8a4e6ff4bf9b	2868e707-bd8e-46d0-82b1-5e6c76974350	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-19	09:30:00	13:00:00	2D	2026-10-12 11:23:57.671435+07
96d50011-41cd-4e0c-8137-3327a037bd0d	2b78b473-e498-4100-b278-4c3abcf75200	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-19	13:00:00	15:03:00	2D	2026-10-12 11:23:57.671435+07
4d149e61-b6d0-495f-beb5-0715bf6a83ca	a3a98f0d-362c-46ae-a190-e6e105d18bc0	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-19	13:00:00	15:28:00	2D	2026-10-12 11:23:57.671435+07
85de4196-c115-4eb1-aa32-1811d856eaae	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-19	13:00:00	15:38:00	2D	2026-10-12 11:23:57.671435+07
95930f85-8b51-47d8-80b2-27258f51a05b	2b78b473-e498-4100-b278-4c3abcf75200	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-19	13:00:00	15:03:00	2D	2026-10-12 11:23:57.671435+07
813aeac0-184e-483b-aede-3e3be306ec6c	a3a98f0d-362c-46ae-a190-e6e105d18bc0	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-19	13:00:00	15:28:00	2D	2026-10-12 11:23:57.671435+07
a2a55ef4-adbe-41cb-a12b-977719fe4c8c	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-19	13:00:00	15:38:00	2D	2026-10-12 11:23:57.671435+07
6612f752-9808-404b-abe5-0a11c79932ac	2b78b473-e498-4100-b278-4c3abcf75200	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-19	13:00:00	15:03:00	2D	2026-10-12 11:23:57.671435+07
ea38f37a-7604-49df-929c-c9cb8e38b522	a3a98f0d-362c-46ae-a190-e6e105d18bc0	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-19	13:00:00	15:28:00	2D	2026-10-12 11:23:57.671435+07
48fa9617-3eb5-4a70-b473-44484bae6078	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-19	13:00:00	15:38:00	2D	2026-10-12 11:23:57.671435+07
b15f6bf6-fb72-42b4-953c-7012e8e9fe87	2b78b473-e498-4100-b278-4c3abcf75200	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-19	13:00:00	15:03:00	2D	2026-10-12 11:23:57.671435+07
6780ad4e-6330-4d2d-b03e-4054e280e5ec	306a0398-0ba0-4665-93f4-2f72348bc52f	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-19	16:30:00	18:57:00	IMAX	2026-10-12 11:23:57.671435+07
f023e0ad-962e-4b2b-a347-ea31101491ac	b686decb-715b-4aec-9752-9f0ea7be1ed1	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-19	16:30:00	18:53:00	IMAX	2026-10-12 11:23:57.671435+07
9a620d99-72b0-4fe2-a6c4-dcb268506a3a	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-19	16:30:00	18:25:00	IMAX	2026-10-12 11:23:57.671435+07
341b27cd-7b4d-4b30-bd63-d9d4c4461309	306a0398-0ba0-4665-93f4-2f72348bc52f	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-19	16:30:00	18:57:00	IMAX	2026-10-12 11:23:57.671435+07
cc1d587d-f2bf-4b4d-8267-15f7b5416987	b686decb-715b-4aec-9752-9f0ea7be1ed1	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-19	16:30:00	18:53:00	IMAX	2026-10-12 11:23:57.671435+07
2a91d112-0ed0-4dac-896b-114e0521fb9a	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-19	16:30:00	18:25:00	IMAX	2026-10-12 11:23:57.671435+07
91db0e7f-1033-4477-8243-f09b3bb3a9c8	306a0398-0ba0-4665-93f4-2f72348bc52f	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-19	16:30:00	18:57:00	IMAX	2026-10-12 11:23:57.671435+07
c0f6b968-ebc5-4ca5-a15c-a66912a4c580	b686decb-715b-4aec-9752-9f0ea7be1ed1	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-19	16:30:00	18:53:00	IMAX	2026-10-12 11:23:57.671435+07
c9d2547a-5ee2-4a3b-a435-f992a38db117	f49538c2-57c9-4c70-91ba-922a9b2a7cdc	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-19	16:30:00	18:25:00	IMAX	2026-10-12 11:23:57.671435+07
9f19aaaf-446e-4661-b7f0-59a5734f5e7e	306a0398-0ba0-4665-93f4-2f72348bc52f	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-19	16:30:00	18:57:00	IMAX	2026-10-12 11:23:57.671435+07
50781a36-f7e1-4cb2-8b0d-990f07f44dfb	32cecd54-f6ce-4281-b441-0a2a1e1ad697	67746a7f-9a3e-4066-b7ac-965f8012ebe0	2026-10-19	20:00:00	22:50:00	4DX	2026-10-12 11:23:57.671435+07
c306ebfd-01d6-4c2b-81b6-7ea412e388b6	c28ed76f-6286-4744-a0c5-237a427f1c8d	709a45fd-ae42-4ae7-9ba9-3e3136559a2f	2026-10-19	20:00:00	22:10:00	4DX	2026-10-12 11:23:57.671435+07
c8c7232d-a083-4ad8-898b-2c340e74fdc4	fb6daf10-29ff-421f-a7e9-6170757f0298	7f5da690-5f42-4dff-8b91-2a62900b4402	2026-10-19	20:00:00	23:04:00	4DX	2026-10-12 11:23:57.671435+07
62d58f57-a93d-4c9a-8d75-5ed384182d6f	32cecd54-f6ce-4281-b441-0a2a1e1ad697	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-19	20:00:00	22:50:00	4DX	2026-10-12 11:23:57.671435+07
d5d1219e-f04f-445d-86b6-de88e79c8cc9	c28ed76f-6286-4744-a0c5-237a427f1c8d	aef42a98-9872-4085-9f7f-211d132b11ec	2026-10-19	20:00:00	22:10:00	4DX	2026-10-12 11:23:57.671435+07
cc03dd4f-39b4-45d2-95d5-f5ac0c562d16	fb6daf10-29ff-421f-a7e9-6170757f0298	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-19	20:00:00	23:04:00	4DX	2026-10-12 11:23:57.671435+07
f3d0369a-7ac8-4207-a6e7-dae7cd622555	32cecd54-f6ce-4281-b441-0a2a1e1ad697	7b7775c6-784b-4a25-a982-4436e7198505	2026-10-19	20:00:00	22:50:00	4DX	2026-10-12 11:23:57.671435+07
2c6f8430-87fe-497a-a5b8-0162a75dac45	c28ed76f-6286-4744-a0c5-237a427f1c8d	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-19	20:00:00	22:10:00	4DX	2026-10-12 11:23:57.671435+07
82c8b2ac-f047-4301-9f05-550e503a4253	fb6daf10-29ff-421f-a7e9-6170757f0298	d68aaeba-46cd-4836-a0e2-a2b1e0fed0f8	2026-10-19	20:00:00	23:04:00	4DX	2026-10-12 11:23:57.671435+07
431b0c9e-945a-4099-98e4-0f3402a8dbf2	32cecd54-f6ce-4281-b441-0a2a1e1ad697	6ca0280c-04d3-4615-8dce-04a677a2da42	2026-10-19	20:00:00	22:50:00	4DX	2026-10-12 11:23:57.671435+07
302553c2-6037-4d4d-8b5d-080ea2e1e8aa	2868e707-bd8e-46d0-82b1-5e6c76974350	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-12	22:00:00	01:15:00	IMAX	2026-09-27 22:44:33.255603+07
278232aa-b6b7-4633-8bf7-30d804cc36f9	eaeba68f-aee4-4cc1-aaf4-f03a7525afa5	297dfc10-2b90-46ba-a609-4f90eb6e2dee	2026-10-06	09:05:00	11:28:00	2D	2026-09-27 22:44:33.255603+07
e8c41ff8-6f14-451c-8188-a155b3dbd655	2868e707-bd8e-46d0-82b1-5e6c76974350	d0d10143-f2d4-4b47-88b9-8e1875d4c51d	2026-10-07	13:55:00	17:10:00	IMAX	2026-09-27 22:44:33.255603+07
f8c13936-c699-48f6-baca-649ef020ace6	32cecd54-f6ce-4281-b441-0a2a1e1ad697	f1ab5868-4dbc-43d2-903f-6a3d809becd5	2026-10-09	10:35:00	13:10:00	2D	2026-09-27 22:44:33.255603+07
d5db181f-caf7-40a0-80ba-cfbce8eaa17d	083b7f00-28df-45bb-acfa-b51f806d6d71	5b46e328-c306-4454-9fcb-87c021f4a18f	2026-10-10	10:40:00	12:57:00	IMAX	2026-09-27 22:44:33.255603+07
546976a3-2dee-438b-bc78-1dd0f3a04270	2868e707-bd8e-46d0-82b1-5e6c76974350	40f9807b-4f8b-4d94-b8fb-4523259a5513	2026-10-11	13:45:00	17:00:00	2D	2026-09-27 22:44:33.255603+07
6af7f3df-e9a9-4a1c-9d27-a13dde5b79fa	083b7f00-28df-45bb-acfa-b51f806d6d71	7dc05d74-75a0-43ee-8586-98654a60f51a	2026-10-12	15:30:00	17:47:00	2D	2026-09-27 22:44:33.255603+07
5b922fdf-a648-4ec0-a2a4-2e805af9a641	2868e707-bd8e-46d0-82b1-5e6c76974350	23a2cc24-d621-463b-83c7-4079e33b2d69	2026-10-12	15:30:00	18:45:00	IMAX	2026-09-27 22:44:33.255603+07
\.


--
-- TOC entry 5319 (class 0 OID 28556)
-- Dependencies: 248
-- Data for Name: ticket; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.ticket (id, booking_id, owner_id, qr_token, status, issued_at, used_at, revoked_at) FROM stdin;
b65e88dd-22b9-4159-ba9a-c767778c0a8a	20417732-6b91-40c5-abf7-da14d6b076fc	0532e415-d82b-4cc9-9575-3164a62b9134	dhGwjTlgVKQf361r4zkmmB7vLQH8lz0S4JFqVszKc2M	active	2026-10-12 03:37:05.939+07	\N	\N
d964bfae-3ea6-42c3-848e-c1173fcf7e77	9dd88a8a-cfd0-49c1-9f82-887412f1479d	0532e415-d82b-4cc9-9575-3164a62b9134	toyg5LwFEU7zsw5ZavgRXJ1eNw7363-M_ejEQ4nfENg	active	2026-10-12 04:07:54.103+07	\N	\N
6a0e1f46-de91-4f89-b5dd-5ac3903a6c18	ef361004-64ac-4850-a977-bb40e07667c4	0532e415-d82b-4cc9-9575-3164a62b9134	6XHVhJYtIM-cpScj30QIiCph9f85s7bza4N2kCmT2YI	active	2026-10-12 04:25:16.945+07	\N	\N
45b012e2-e7a4-4930-b792-96e4517a1f74	8e6d5708-333f-4571-9ab3-e9f7f07f1af0	0532e415-d82b-4cc9-9575-3164a62b9134	UaqqRRGQ1Ga99fp6Jp2nheN4JDtWK1zRmrOuCAMinBg	active	2026-10-12 04:40:39.374+07	\N	\N
\.


--
-- TOC entry 5310 (class 0 OID 24941)
-- Dependencies: 239
-- Data for Name: ticket_transfer; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.ticket_transfer (id, sender_id, recipient_id, transferred_seats, transfer_snacks, status, created_at, ticket_id) FROM stdin;
\.


--
-- TOC entry 5291 (class 0 OID 24710)
-- Dependencies: 220
-- Data for Name: user; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."user" (id, email, password_hash, fullname, phone, dob, avatar_url, role, created_at, updated_at) FROM stdin;
36d4b114-f98b-4d81-b85a-2b12c83763a0	admin@primseat.com	$2b$10$4VeTugobg0Kzgh2vsBq4ouOVGvXIwYmy9UtLgy49VOZu2YvHGUCH6	Admin	0901234567	\N	\N	ADMIN	2026-09-04 13:19:23.181+07	2026-09-04 13:19:23.181+07
2b120fc1-b911-4ccb-9c92-489f4085bc3b	user1@example.com	$2b$10$yEvyXQDnFknCN4xwlaUTiO0muhK5kBtGLmir/x0NSmTIcgwRWUOUe	Nguyen Van A	0912345678	1995-03-15	\N	USER	2026-09-04 13:19:23.262+07	2026-09-04 13:19:23.262+07
41a1bc2e-9019-4ef5-9f81-ce137b64351f	user2@example.com	$2b$10$FKXRVWrN9UnSm1EqbQq6o.jv8ql4IfXHFgQWYROQ1ynTUf44.Jwse	Tran Thi B	0923456789	1998-07-22	\N	USER	2026-09-04 13:19:23.337+07	2026-09-04 13:19:23.337+07
8a932952-45f4-44fb-920f-443034a15cd7	test@example.com	$2b$10$FtmkSiUbB3IDI0mKkQE.POXgWQpmOYUmEg3hi0.UiJNidijtUzmem	Test User	\N	\N	\N	USER	2026-09-05 13:20:56.722+07	2026-09-05 13:20:56.722+07
0532e415-d82b-4cc9-9575-3164a62b9134	asd@gmail.com	$2b$10$nwqw4pwFPLgAYqNnOsyRYOUkCpPR5kQArvCcZzIoW3sictv05z5he	phan hoang quoc khanh	\N	\N	\N	USER	2026-09-08 13:09:43.262+07	2026-09-08 13:09:43.262+07
dc701384-1292-4a5b-b7a5-907c7d88acfa	reviewer01@primseat.dev	$2b$10$4VeTugobg0Kzgh2vsBq4ouOVGvXIwYmy9UtLgy49VOZu2YvHGUCH6	Test Reviewer 01	\N	\N	\N	USER	2026-09-27 15:58:57.596701+07	2026-09-27 15:58:57.596701+07
d36f5e18-7715-4ad1-a3ca-14e8366ae7bf	reviewer02@primseat.dev	$2b$10$4VeTugobg0Kzgh2vsBq4ouOVGvXIwYmy9UtLgy49VOZu2YvHGUCH6	Test Reviewer 02	\N	\N	\N	USER	2026-09-27 15:58:57.596701+07	2026-09-27 15:58:57.596701+07
1b317f7f-9b4c-4eb8-b181-3e0d97f77032	reviewer03@primseat.dev	$2b$10$4VeTugobg0Kzgh2vsBq4ouOVGvXIwYmy9UtLgy49VOZu2YvHGUCH6	Test Reviewer 03	\N	\N	\N	USER	2026-09-27 15:58:57.596701+07	2026-09-27 15:58:57.596701+07
dfdbc0cb-97a7-4e58-be55-316f5e3be7c6	reviewer04@primseat.dev	$2b$10$4VeTugobg0Kzgh2vsBq4ouOVGvXIwYmy9UtLgy49VOZu2YvHGUCH6	Test Reviewer 04	\N	\N	\N	USER	2026-09-27 15:58:57.596701+07	2026-09-27 15:58:57.596701+07
9c1377c7-8166-4434-947d-6689f0f30ce5	reviewer05@primseat.dev	$2b$10$4VeTugobg0Kzgh2vsBq4ouOVGvXIwYmy9UtLgy49VOZu2YvHGUCH6	Test Reviewer 05	\N	\N	\N	USER	2026-09-27 15:58:57.596701+07	2026-09-27 15:58:57.596701+07
e2cf612e-df3a-4059-b59b-8070b9162d8c	reviewer06@primseat.dev	$2b$10$4VeTugobg0Kzgh2vsBq4ouOVGvXIwYmy9UtLgy49VOZu2YvHGUCH6	Test Reviewer 06	\N	\N	\N	USER	2026-09-27 15:58:57.596701+07	2026-09-27 15:58:57.596701+07
81abc3da-b029-40de-8794-7ac6633af1c6	reviewer07@primseat.dev	$2b$10$4VeTugobg0Kzgh2vsBq4ouOVGvXIwYmy9UtLgy49VOZu2YvHGUCH6	Test Reviewer 07	\N	\N	\N	USER	2026-09-27 15:58:57.596701+07	2026-09-27 15:58:57.596701+07
c9720de8-2768-4e83-b710-adb725f60bb6	reviewer08@primseat.dev	$2b$10$4VeTugobg0Kzgh2vsBq4ouOVGvXIwYmy9UtLgy49VOZu2YvHGUCH6	Test Reviewer 08	\N	\N	\N	USER	2026-09-27 15:58:57.596701+07	2026-09-27 15:58:57.596701+07
fc81f658-8eb4-464d-beb5-d8443623095c	reviewer09@primseat.dev	$2b$10$4VeTugobg0Kzgh2vsBq4ouOVGvXIwYmy9UtLgy49VOZu2YvHGUCH6	Test Reviewer 09	\N	\N	\N	USER	2026-09-27 15:58:57.596701+07	2026-09-27 15:58:57.596701+07
8de53226-2f70-4074-aef7-5768102612b9	reviewer10@primseat.dev	$2b$10$4VeTugobg0Kzgh2vsBq4ouOVGvXIwYmy9UtLgy49VOZu2YvHGUCH6	Test Reviewer 10	\N	\N	\N	USER	2026-09-27 15:58:57.596701+07	2026-09-27 15:58:57.596701+07
14afecd0-904e-4d94-a452-228dcee00871	smoke.a@example.com	$2b$10$sJxQhGmLPI9HWlmH/wmAFueEIbEsCq2AVoeL6TA/BGh9LF3EsfnrS	Smoke Tester A	\N	\N	\N	USER	2026-10-05 04:46:49.938+07	2026-10-05 04:46:49.938+07
a57fcf00-1eea-4a5d-bf93-23f93412267c	smoke.b@example.com	$2b$10$MCjNDBPRG./2vftm2hYdiuKnEL6wgww39091k9ZSxBBOoYc9DzQmS	Smoke Tester B	\N	\N	\N	USER	2026-10-05 04:46:50.061+07	2026-10-05 04:46:50.061+07
\.


--
-- TOC entry 5313 (class 0 OID 24985)
-- Dependencies: 242
-- Data for Name: wishlist; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.wishlist (user_id, movie_id) FROM stdin;
\.


--
-- TOC entry 5019 (class 2606 OID 24709)
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- TOC entry 5095 (class 2606 OID 25228)
-- Name: age_rating age_rating_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.age_rating
    ADD CONSTRAINT age_rating_pkey PRIMARY KEY (id);


--
-- TOC entry 5061 (class 2606 OID 24902)
-- Name: booking_combo booking_combo_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.booking_combo
    ADD CONSTRAINT booking_combo_pkey PRIMARY KEY (id);


--
-- TOC entry 5066 (class 2606 OID 24925)
-- Name: booking_food booking_food_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.booking_food
    ADD CONSTRAINT booking_food_pkey PRIMARY KEY (id);


--
-- TOC entry 5051 (class 2606 OID 24869)
-- Name: booking booking_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT booking_pkey PRIMARY KEY (id);


--
-- TOC entry 5056 (class 2606 OID 24880)
-- Name: booking_seat booking_seat_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.booking_seat
    ADD CONSTRAINT booking_seat_pkey PRIMARY KEY (id);


--
-- TOC entry 5032 (class 2606 OID 24769)
-- Name: cast_member cast_member_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cast_member
    ADD CONSTRAINT cast_member_pkey PRIMARY KEY (id);


--
-- TOC entry 5036 (class 2606 OID 24790)
-- Name: cinema cinema_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cinema
    ADD CONSTRAINT cinema_pkey PRIMARY KEY (id);


--
-- TOC entry 5058 (class 2606 OID 24892)
-- Name: combo combo_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.combo
    ADD CONSTRAINT combo_pkey PRIMARY KEY (id);


--
-- TOC entry 5063 (class 2606 OID 24915)
-- Name: food_item food_item_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.food_item
    ADD CONSTRAINT food_item_pkey PRIMARY KEY (id);


--
-- TOC entry 5092 (class 2606 OID 25211)
-- Name: format format_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.format
    ADD CONSTRAINT format_pkey PRIMARY KEY (id);


--
-- TOC entry 5028 (class 2606 OID 24753)
-- Name: genre genre_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.genre
    ADD CONSTRAINT genre_pkey PRIMARY KEY (id);


--
-- TOC entry 5034 (class 2606 OID 24778)
-- Name: movie_cast movie_cast_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.movie_cast
    ADD CONSTRAINT movie_cast_pkey PRIMARY KEY (movie_id, cast_id);


--
-- TOC entry 5030 (class 2606 OID 24760)
-- Name: movie_genre movie_genre_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.movie_genre
    ADD CONSTRAINT movie_genre_pkey PRIMARY KEY (movie_id, genre_id);


--
-- TOC entry 5024 (class 2606 OID 24744)
-- Name: movie movie_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.movie
    ADD CONSTRAINT movie_pkey PRIMARY KEY (id);


--
-- TOC entry 5084 (class 2606 OID 25008)
-- Name: notification notification_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.notification
    ADD CONSTRAINT notification_pkey PRIMARY KEY (id);


--
-- TOC entry 5069 (class 2606 OID 24940)
-- Name: payment payment_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.payment
    ADD CONSTRAINT payment_pkey PRIMARY KEY (id);


--
-- TOC entry 5086 (class 2606 OID 25180)
-- Name: refresh_token refresh_token_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.refresh_token
    ADD CONSTRAINT refresh_token_pkey PRIMARY KEY (id);


--
-- TOC entry 5076 (class 2606 OID 24971)
-- Name: refund refund_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.refund
    ADD CONSTRAINT refund_pkey PRIMARY KEY (id);


--
-- TOC entry 5079 (class 2606 OID 24984)
-- Name: review review_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_pkey PRIMARY KEY (id);


--
-- TOC entry 5038 (class 2606 OID 24800)
-- Name: room room_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.room
    ADD CONSTRAINT room_pkey PRIMARY KEY (id);


--
-- TOC entry 5045 (class 2606 OID 24835)
-- Name: room_seat_config room_seat_config_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.room_seat_config
    ADD CONSTRAINT room_seat_config_pkey PRIMARY KEY (id);


--
-- TOC entry 5042 (class 2606 OID 24822)
-- Name: seat seat_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.seat
    ADD CONSTRAINT seat_pkey PRIMARY KEY (id);


--
-- TOC entry 5099 (class 2606 OID 26285)
-- Name: seat_reservation seat_reservation_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.seat_reservation
    ADD CONSTRAINT seat_reservation_pkey PRIMARY KEY (id);


--
-- TOC entry 5040 (class 2606 OID 24810)
-- Name: seat_type seat_type_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.seat_type
    ADD CONSTRAINT seat_type_pkey PRIMARY KEY (id);


--
-- TOC entry 5049 (class 2606 OID 24852)
-- Name: showtime showtime_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.showtime
    ADD CONSTRAINT showtime_pkey PRIMARY KEY (id);


--
-- TOC entry 5105 (class 2606 OID 28570)
-- Name: ticket ticket_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ticket
    ADD CONSTRAINT ticket_pkey PRIMARY KEY (id);


--
-- TOC entry 5072 (class 2606 OID 24957)
-- Name: ticket_transfer ticket_transfer_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ticket_transfer
    ADD CONSTRAINT ticket_transfer_pkey PRIMARY KEY (id);


--
-- TOC entry 5022 (class 2606 OID 24726)
-- Name: user user_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."user"
    ADD CONSTRAINT user_pkey PRIMARY KEY (id);


--
-- TOC entry 5082 (class 2606 OID 24991)
-- Name: wishlist wishlist_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.wishlist
    ADD CONSTRAINT wishlist_pkey PRIMARY KEY (user_id, movie_id);


--
-- TOC entry 5093 (class 1259 OID 25230)
-- Name: age_rating_name_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX age_rating_name_key ON public.age_rating USING btree (name);


--
-- TOC entry 5059 (class 1259 OID 25015)
-- Name: booking_combo_booking_id_combo_id_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX booking_combo_booking_id_combo_id_key ON public.booking_combo USING btree (booking_id, combo_id);


--
-- TOC entry 5064 (class 1259 OID 25016)
-- Name: booking_food_booking_id_food_item_id_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX booking_food_booking_id_food_item_id_key ON public.booking_food USING btree (booking_id, food_item_id);


--
-- TOC entry 5054 (class 1259 OID 25014)
-- Name: booking_seat_booking_id_seat_id_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX booking_seat_booking_id_seat_id_key ON public.booking_seat USING btree (booking_id, seat_id);


--
-- TOC entry 5052 (class 1259 OID 27425)
-- Name: booking_status_expires_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX booking_status_expires_at_idx ON public.booking USING btree (status, expires_at);


--
-- TOC entry 5053 (class 1259 OID 27424)
-- Name: booking_user_id_showtime_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX booking_user_id_showtime_id_idx ON public.booking USING btree (user_id, showtime_id);


--
-- TOC entry 5090 (class 1259 OID 25229)
-- Name: format_name_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX format_name_key ON public.format USING btree (name);


--
-- TOC entry 5026 (class 1259 OID 25011)
-- Name: genre_name_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX genre_name_key ON public.genre USING btree (name);


--
-- TOC entry 5025 (class 1259 OID 25010)
-- Name: movie_slug_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX movie_slug_key ON public.movie USING btree (slug);


--
-- TOC entry 5067 (class 1259 OID 28574)
-- Name: payment_booking_id_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX payment_booking_id_status_idx ON public.payment USING btree (booking_id, status);


--
-- TOC entry 5070 (class 1259 OID 25018)
-- Name: payment_transaction_ref_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX payment_transaction_ref_key ON public.payment USING btree (transaction_ref);


--
-- TOC entry 5087 (class 1259 OID 25182)
-- Name: refresh_token_token_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX refresh_token_token_idx ON public.refresh_token USING btree (token);


--
-- TOC entry 5088 (class 1259 OID 25181)
-- Name: refresh_token_token_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX refresh_token_token_key ON public.refresh_token USING btree (token);


--
-- TOC entry 5089 (class 1259 OID 25183)
-- Name: refresh_token_user_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX refresh_token_user_id_idx ON public.refresh_token USING btree (user_id);


--
-- TOC entry 5074 (class 1259 OID 25019)
-- Name: refund_payment_id_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX refund_payment_id_key ON public.refund USING btree (payment_id);


--
-- TOC entry 5077 (class 1259 OID 27426)
-- Name: review_movie_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX review_movie_id_idx ON public.review USING btree (movie_id);


--
-- TOC entry 5080 (class 1259 OID 25020)
-- Name: review_user_id_movie_id_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX review_user_id_movie_id_key ON public.review USING btree (user_id, movie_id);


--
-- TOC entry 5046 (class 1259 OID 25013)
-- Name: room_seat_config_room_id_row_label_segment_start_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX room_seat_config_room_id_row_label_segment_start_key ON public.room_seat_config USING btree (room_id, row_label, segment_start);


--
-- TOC entry 5096 (class 1259 OID 27427)
-- Name: seat_reservation_booking_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX seat_reservation_booking_id_idx ON public.seat_reservation USING btree (booking_id);


--
-- TOC entry 5097 (class 1259 OID 26287)
-- Name: seat_reservation_expires_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX seat_reservation_expires_at_idx ON public.seat_reservation USING btree (expires_at);


--
-- TOC entry 5100 (class 1259 OID 26288)
-- Name: seat_reservation_showtime_id_seat_id_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX seat_reservation_showtime_id_seat_id_key ON public.seat_reservation USING btree (showtime_id, seat_id);


--
-- TOC entry 5101 (class 1259 OID 26286)
-- Name: seat_reservation_user_id_showtime_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX seat_reservation_user_id_showtime_id_idx ON public.seat_reservation USING btree (user_id, showtime_id);


--
-- TOC entry 5043 (class 1259 OID 25012)
-- Name: seat_room_id_row_label_seat_number_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX seat_room_id_row_label_seat_number_key ON public.seat USING btree (room_id, row_label, seat_number);


--
-- TOC entry 5047 (class 1259 OID 27428)
-- Name: showtime_movie_id_date_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX showtime_movie_id_date_idx ON public.showtime USING btree (movie_id, date);


--
-- TOC entry 5102 (class 1259 OID 28571)
-- Name: ticket_booking_id_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX ticket_booking_id_key ON public.ticket USING btree (booking_id);


--
-- TOC entry 5103 (class 1259 OID 28573)
-- Name: ticket_owner_id_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ticket_owner_id_status_idx ON public.ticket USING btree (owner_id, status);


--
-- TOC entry 5106 (class 1259 OID 28572)
-- Name: ticket_qr_token_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX ticket_qr_token_key ON public.ticket USING btree (qr_token);


--
-- TOC entry 5073 (class 1259 OID 28575)
-- Name: ticket_transfer_recipient_id_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ticket_transfer_recipient_id_status_idx ON public.ticket_transfer USING btree (recipient_id, status);


--
-- TOC entry 5020 (class 1259 OID 25009)
-- Name: user_email_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX user_email_key ON public."user" USING btree (email);


--
-- TOC entry 5122 (class 2606 OID 25096)
-- Name: booking_combo booking_combo_booking_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.booking_combo
    ADD CONSTRAINT booking_combo_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES public.booking(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5123 (class 2606 OID 25101)
-- Name: booking_combo booking_combo_combo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.booking_combo
    ADD CONSTRAINT booking_combo_combo_id_fkey FOREIGN KEY (combo_id) REFERENCES public.combo(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5124 (class 2606 OID 25106)
-- Name: booking_food booking_food_booking_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.booking_food
    ADD CONSTRAINT booking_food_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES public.booking(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5125 (class 2606 OID 25111)
-- Name: booking_food booking_food_food_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.booking_food
    ADD CONSTRAINT booking_food_food_item_id_fkey FOREIGN KEY (food_item_id) REFERENCES public.food_item(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5120 (class 2606 OID 25086)
-- Name: booking_seat booking_seat_booking_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.booking_seat
    ADD CONSTRAINT booking_seat_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES public.booking(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5121 (class 2606 OID 25091)
-- Name: booking_seat booking_seat_seat_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.booking_seat
    ADD CONSTRAINT booking_seat_seat_id_fkey FOREIGN KEY (seat_id) REFERENCES public.seat(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5118 (class 2606 OID 25081)
-- Name: booking booking_showtime_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT booking_showtime_id_fkey FOREIGN KEY (showtime_id) REFERENCES public.showtime(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5119 (class 2606 OID 25076)
-- Name: booking booking_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.booking
    ADD CONSTRAINT booking_user_id_fkey FOREIGN KEY (user_id) REFERENCES public."user"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5109 (class 2606 OID 25036)
-- Name: movie_cast movie_cast_cast_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.movie_cast
    ADD CONSTRAINT movie_cast_cast_id_fkey FOREIGN KEY (cast_id) REFERENCES public.cast_member(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5110 (class 2606 OID 25031)
-- Name: movie_cast movie_cast_movie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.movie_cast
    ADD CONSTRAINT movie_cast_movie_id_fkey FOREIGN KEY (movie_id) REFERENCES public.movie(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5107 (class 2606 OID 25026)
-- Name: movie_genre movie_genre_genre_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.movie_genre
    ADD CONSTRAINT movie_genre_genre_id_fkey FOREIGN KEY (genre_id) REFERENCES public.genre(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5108 (class 2606 OID 25021)
-- Name: movie_genre movie_genre_movie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.movie_genre
    ADD CONSTRAINT movie_genre_movie_id_fkey FOREIGN KEY (movie_id) REFERENCES public.movie(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5135 (class 2606 OID 25161)
-- Name: notification notification_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.notification
    ADD CONSTRAINT notification_user_id_fkey FOREIGN KEY (user_id) REFERENCES public."user"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5126 (class 2606 OID 25116)
-- Name: payment payment_booking_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.payment
    ADD CONSTRAINT payment_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES public.booking(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5136 (class 2606 OID 25184)
-- Name: refresh_token refresh_token_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.refresh_token
    ADD CONSTRAINT refresh_token_user_id_fkey FOREIGN KEY (user_id) REFERENCES public."user"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5130 (class 2606 OID 25136)
-- Name: refund refund_payment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.refund
    ADD CONSTRAINT refund_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES public.payment(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5131 (class 2606 OID 25146)
-- Name: review review_movie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_movie_id_fkey FOREIGN KEY (movie_id) REFERENCES public.movie(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5132 (class 2606 OID 25141)
-- Name: review review_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_user_id_fkey FOREIGN KEY (user_id) REFERENCES public."user"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5111 (class 2606 OID 25041)
-- Name: room room_cinema_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.room
    ADD CONSTRAINT room_cinema_id_fkey FOREIGN KEY (cinema_id) REFERENCES public.cinema(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5114 (class 2606 OID 25056)
-- Name: room_seat_config room_seat_config_room_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.room_seat_config
    ADD CONSTRAINT room_seat_config_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.room(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5115 (class 2606 OID 25061)
-- Name: room_seat_config room_seat_config_seat_type_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.room_seat_config
    ADD CONSTRAINT room_seat_config_seat_type_id_fkey FOREIGN KEY (seat_type_id) REFERENCES public.seat_type(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5137 (class 2606 OID 26304)
-- Name: seat_reservation seat_reservation_booking_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.seat_reservation
    ADD CONSTRAINT seat_reservation_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES public.booking(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5138 (class 2606 OID 26294)
-- Name: seat_reservation seat_reservation_seat_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.seat_reservation
    ADD CONSTRAINT seat_reservation_seat_id_fkey FOREIGN KEY (seat_id) REFERENCES public.seat(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5139 (class 2606 OID 26289)
-- Name: seat_reservation seat_reservation_showtime_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.seat_reservation
    ADD CONSTRAINT seat_reservation_showtime_id_fkey FOREIGN KEY (showtime_id) REFERENCES public.showtime(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5140 (class 2606 OID 26299)
-- Name: seat_reservation seat_reservation_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.seat_reservation
    ADD CONSTRAINT seat_reservation_user_id_fkey FOREIGN KEY (user_id) REFERENCES public."user"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5112 (class 2606 OID 25046)
-- Name: seat seat_room_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.seat
    ADD CONSTRAINT seat_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.room(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5113 (class 2606 OID 25051)
-- Name: seat seat_seat_type_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.seat
    ADD CONSTRAINT seat_seat_type_id_fkey FOREIGN KEY (seat_type_id) REFERENCES public.seat_type(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5116 (class 2606 OID 25066)
-- Name: showtime showtime_movie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.showtime
    ADD CONSTRAINT showtime_movie_id_fkey FOREIGN KEY (movie_id) REFERENCES public.movie(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5117 (class 2606 OID 25071)
-- Name: showtime showtime_room_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.showtime
    ADD CONSTRAINT showtime_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.room(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5141 (class 2606 OID 28581)
-- Name: ticket ticket_booking_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ticket
    ADD CONSTRAINT ticket_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES public.booking(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5142 (class 2606 OID 28586)
-- Name: ticket ticket_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ticket
    ADD CONSTRAINT ticket_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public."user"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5127 (class 2606 OID 25131)
-- Name: ticket_transfer ticket_transfer_recipient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ticket_transfer
    ADD CONSTRAINT ticket_transfer_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES public."user"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5128 (class 2606 OID 25126)
-- Name: ticket_transfer ticket_transfer_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ticket_transfer
    ADD CONSTRAINT ticket_transfer_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public."user"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5129 (class 2606 OID 28576)
-- Name: ticket_transfer ticket_transfer_ticket_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ticket_transfer
    ADD CONSTRAINT ticket_transfer_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES public.ticket(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5133 (class 2606 OID 25156)
-- Name: wishlist wishlist_movie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.wishlist
    ADD CONSTRAINT wishlist_movie_id_fkey FOREIGN KEY (movie_id) REFERENCES public.movie(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5134 (class 2606 OID 25151)
-- Name: wishlist wishlist_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.wishlist
    ADD CONSTRAINT wishlist_user_id_fkey FOREIGN KEY (user_id) REFERENCES public."user"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5326 (class 0 OID 0)
-- Dependencies: 5
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: postgres
--

REVOKE USAGE ON SCHEMA public FROM PUBLIC;


-- Completed on 2026-10-15 15:27:34

--
-- PostgreSQL database dump complete
--

\unrestrict AqHAZveMneDFtD6ZkAp3vdW4dvKhqXfUFWQziTkewVy9BcIeiqcNi49IcWsxq8k

