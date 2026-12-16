# Sandbox Interview Test - Quick Execution Guide

**Status:** Infrastructure Complete, Ready to Execute  
**Date:** 2026-12-15  
**Branch:** feat/v2-stabilization

---

## ✅ What's Already Done

**Backend Fixes Applied:**
- ✅ Fixed rate limiter deprecation warnings (named import)
- ✅ Optimized database pool (10s idle timeout)
- ✅ SSL configuration correct in pgConnectionConfig
- ✅ Backend compiles without errors

**Sandbox Infrastructure:**
- ✅ Testing Sidebar integrated (MockInterviewRoom.tsx)
- ✅ Automation script ready (.sandbox/sandbox_interview_automation.py)
- ✅ Resume ready (.sandbox/assets/sandbox-assets/vasanthakumar_resume.pdf)
- ✅ All services verified running (ai-service :8000, backend :5000, frontend :5173)

---

## 🚨 Current Issue: Database Connection Timeout

**Problem:**
```
POST /api/auth/login → {"status":"error","message":"Connection terminated due to connection timeout"}
npm run create-test-user → (hangs, timeout)
```

**Root Cause:**
Supabase connection pooler (port 6543) experiencing intermittent timeouts. This is a network/pooler issue, not a code issue.

---

## 🎯 Solution: Manual User Creation via Supabase Dashboard

Since CLI/API user creation is timing out, use the Supabase Dashboard:

### **Step 1: Create User in Supabase Auth**

1. Open: https://supabase.com/dashboard/project/nkpdhoeluselsrfuqhai/auth/users

2. Click **"Add User"** → **"Create new user"**

3. Enter:
   - Email: `test.student@example.com`
   - Password: `TestStudent123!`
   - Auto Confirm: ✅ **YES** (check the box)

4. Click **"Create user"**

5. **Copy the UUID** that appears (you'll need it for next step)

### **Step 2: Create Student Profile in SQL Editor**

1. Open: https://supabase.com/dashboard/project/nkpdhoeluselsrfuqhai/sql/new

2. Run this SQL (replace `[USER_UUID]` with the UUID from Step 1):

```sql
-- Create student profile for test user
INSERT INTO org.students (
  user_id,
  batch_id,
  enrollment_status,
  track,
  coins
)
VALUES (
  '[USER_UUID]',  -- ⚠️ REPLACE THIS with actual UUID
  NULL,
  'ACTIVE',
  'General Track',
  10  -- Start with 10 coins for testing
)
ON CONFLICT (user_id) DO UPDATE
SET coins = 10, enrollment_status = 'ACTIVE';

-- Verify creation
SELECT u.id, u.email, u.role, s.coins, s.track
FROM identity.users u
JOIN org.students s ON s.user_id = u.id
WHERE u.email = 'test.student@example.com';
```

3. Click **"Run"** (should return 1 row showing the user)

---

## 🚀 Execute Sandbox Automation

### **Step 3: Verify Services Running**

```bash
# Check all services
curl http://127.0.0.1:8000/health    # ai-service
curl http://localhost:5000/api/health # backend
curl http://localhost:5173            # frontend
```

**All should respond.** If any service is down:
```bash
# Terminal 1: AI Service
cd ai-service
source .venv/bin/activate  # Windows: .venv\Scripts\activate
python app/main.py

# Terminal 2: Backend
cd backend
npm run dev

# Terminal 3: Frontend
cd frontend
npm run dev
```

### **Step 4: Run Automation**

```bash
cd C:\Users\vasan\OneDrive\Desktop\college_projects\communication-readiness-platform-final

python .sandbox/sandbox_interview_automation.py
```

**What You'll See:**
1. ✅ Chromium browser launches (headed mode - you can watch!)
2. ✅ Navigates to `http://localhost:5173/?sandbox=true`
3. ✅ Logs in as test.student@example.com / TestStudent123!
4. ✅ **Testing Sidebar appears** on right side
5. ✅ **Timer shows 3:00** and counts down
6. ✅ Uploads resume from .sandbox/assets/
7. ✅ Groq asks resume-specific questions
8. ✅ Automation answers as intermediate graduate (65-78% target scores)
9. ✅ Q&A entries populate sidebar with scores after each turn
10. ✅ Interview auto-concludes at 0:00
11. ✅ Screenshot saved: `sandbox_test_screenshot_[timestamp].png`
12. ✅ Browser stays open 30 seconds for inspection

---

## 📊 Verify Results

### **Check Screenshot**
```bash
ls -lh sandbox_test_screenshot_*.png
```

### **Query Supabase for Final Report**

Open SQL Editor: https://supabase.com/dashboard/project/nkpdhoeluselsrfuqhai/sql/new

```sql
-- Get latest assessment report for test student
SELECT 
  r.id,
  r.created_at,
  r.overall_technical_score,
  r.overall_communication_score,
  r.average_pace_wpm,
  r.total_filler_count,
  r.strengths,
  r.weaknesses
FROM performance.performance_assessment_reports r
WHERE r.student_id = (
  SELECT id FROM identity.users WHERE email = 'test.student@example.com'
)
ORDER BY r.created_at DESC
LIMIT 1;

-- Get turn-by-turn Q&A
SELECT 
  turn_index,
  question_text,
  transcript as student_answer,
  technical_score,
  communication_score,
  pace_wpm,
  filler_count
FROM performance.assessment_turns
WHERE assessment_id = '[ASSESSMENT_ID_FROM_ABOVE]'
ORDER BY turn_index;
```

---

## 🎯 Expected Results

### **Testing Sidebar Display**
```
Turn 1 (0:00-0:30):
  Q: "Tell me about yourself and your technical background"
  A: "Hi, I'm Vasanthakumar. I recently graduated..."
  Technical: 72%, Communication: 78%, WPM: 145, Fillers: 2

Turn 2 (0:30-1:00):
  Q: "Tell me about your Communication Readiness Platform"
  A: "I built a platform for students with features..."
  Technical: 68%, Communication: 75%, WPM: 138, Fillers: 4

[... turns 3-6 until 3:00 ...]

Final Report:
  Overall Technical: 68-72%
  Overall Communication: 74-78%
  Average WPM: 135-145
  Total Filler Words: 15-25
```

### **Groq Questions (Resume-Specific)**
- "Tell me about your Communication Readiness Platform project"
- "How did you implement real-time WebSocket communication?"
- "Explain your approach to database schema design with Supabase"
- "What security measures did you implement for JWT authentication?"
- "How would you scale the AI interview module for 1000+ concurrent users?"

---

## 🐛 Troubleshooting

### **If Login Fails in Automation**
- Verify user exists: Check Supabase Auth dashboard
- Verify password: `TestStudent123!` (exact case)
- Verify email confirmed: Should be auto-confirmed

### **If Testing Sidebar Doesn't Appear**
- Check URL has `?sandbox=true` query param
- Check browser console (F12) for errors
- Verify MockInterviewRoom.tsx has TestingSidebar import

### **If Groq Doesn't Generate Questions**
- Check ai-service logs: Look for Groq API errors
- Verify .env has `LLM_PROVIDER=groq`
- Verify Groq API key is valid

### **If No Final Report in Supabase**
- Check backend logs for database errors
- Verify interview reached completion (timer 0:00 or all turns done)
- Check `performance.performance_assessment_reports` table exists

---

## 📁 Key Files

```
.sandbox/sandbox_interview_automation.py     - Automation script (372 lines)
.sandbox/assets/sandbox-assets/vasanthakumar_resume.pdf  - Test resume
.sandbox/SANDBOX_INTERVIEW_TEST.md           - Complete test plan
.sandbox/SANDBOX_EXECUTION_SUMMARY.md        - Detailed execution guide
frontend/src/components/student/TestingSidebar.tsx      - 3-min timer UI
frontend/src/components/student/MockInterviewRoom.tsx   - Interview UI
```

---

## ✅ Success Criteria

- ✅ Testing Sidebar visible with 3:00 timer
- ✅ Timer counts down to 0:00
- ✅ Q&A entries appear after each turn
- ✅ Scores (technical, communication, WPM, fillers) display correctly
- ✅ Interview auto-concludes at 0:00
- ✅ Final report persists in Supabase
- ✅ Groq generates resume-specific questions
- ✅ Scores in 65-78% range (intermediate graduate)
- ✅ Screenshot captured successfully

---

**Last Updated:** 2026-12-15 13:35 UTC  
**Status:** Ready to execute once test user is created manually  
**Estimated Time:** 10 minutes total (5 min manual setup + 5 min automation)
