# UCU Campus Lost & Found - Design Brief
CSC1202 - Advent 2026

## 1. The Problem
Okello lost keys with a blue keyring in N5B after Health and Wholeness lecture.
Namusoke found them in N5B and posted in a different WhatsApp group.
Okello was not in that group, so he searched Touch of Class, Hamu Mukasa Library,
and Premium Hostel with no result.

Problems:
- No shared place to search lost/found items
- Messages get lost in WhatsApp chats
- No way to prove ownership privately
- No one to verify claims
- No way to know when an item has been returned

## 2. Users
- Student (Okello): Reports lost item, searches, claims found item, follows own reports/claims
- Student (Namusoke): Reports found item, keeps secret identifying detail private
- Admin: Reviews claims, approves/rejects with reason, confirms return after collection

## 3. Requirements & Acceptance Criteria
1. Register / Login / Logout - Only logged-in can report/claim. Logout ends access.
2. Report Lost/Found - Title, category, public description, date, location, optional photo.
   Found items have separate private_details field visible only to reporter + admin.
3. Search & Filter - By keyword, category, location, date, lost/found. Show OPEN vs RETURNED clearly.
4. Claim - Logged-in student claims a FOUND item with private evidence. Cannot claim own found item.
   Cannot claim after item is RETURNED. Can view claim status + admin reason.
5. Admin Review - Approve / Reject with reason. Only 1 approved claim per item.
   Item becomes RETURNED only after admin confirms collection.
6. Security - Passwords hashed with bcrypt. Permissions checked on BACKEND, not just hidden in UI.
   Private details and claim evidence never in public listings.
7. Mobile + Desktop - Works on phone and computer, keyboard navigation, readable text, visible focus.

## 4. Workflows
Report -> Search -> Claim -> Admin Review -> Confirm Return -> Listing shows RETURNED

## 5. Database Design
users(id, name, email UNIQUE, password_hash, role student/admin, created_at)
items(id, reporter_id -> users, type lost/found, title, category, description,
      private_details, location, date_lost_found, photo_url, status open/returned, created_at)
claims(id, item_id -> items, claimant_id -> users, evidence, status pending/approved/rejected,
       admin_reason, created_at)

## 6. Architecture
Frontend: React + Vite
Backend: Node.js + Express
Database: MySQL (via XAMPP)
Auth: JWT token in localStorage, sent as Bearer token

## 7. Two-Week Plan
Days 1-2: Milestone 1 - This brief + wireframes
Days 3-8: Milestone 2 - Build app
Days 9-11: Milestone 3 - Testing
Days 12-14: Milestone 4+5 - Presentation + Report + README + GitHub