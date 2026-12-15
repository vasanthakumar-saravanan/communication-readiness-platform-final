#!/usr/bin/env python3
"""
Live Browser Sandbox Test for AI Interview Module
Automates a 3-minute interview session with Groq-generated questions
Answers as an intermediate graduate persona
"""

import asyncio
import os
import time
from pathlib import Path
from playwright.async_api import async_playwright, Page, expect

# Configuration
BASE_URL = "http://localhost:5173"
LOGIN_EMAIL = "test.student@example.com"
LOGIN_PASSWORD = "TestStudent123!"
RESUME_PATH = Path(__file__).parent / "sandbox-assets" / "vasanthakumar_resume.pdf"

# Intermediate graduate persona responses - realistic, solid understanding, occasional gaps
INTERMEDIATE_RESPONSES = {
    "introduce": "Hi, I'm Vasanthakumar. I recently graduated and I've been working on full-stack development projects. I'm comfortable with JavaScript, React, and Node.js, and I've built a couple of web applications during my studies. I'm still learning best practices for large-scale systems, but I'm eager to improve and contribute to real-world projects.",

    "technical_general": "Yes, I have experience with that. I've used it in a few projects and I'm familiar with the core concepts. There might be some advanced patterns I haven't encountered yet, but I can handle the fundamental use cases and I'm quick to learn when I come across something new.",

    "explain_project": "In my recent project, I built a communication platform for students. It has features like mock interviews, skill tracking, and admin dashboards. I used React for the frontend with Vite for bundling, Express for the backend API, and Supabase for the database. The architecture follows a typical client-server pattern with REST APIs. I implemented authentication using JWT tokens and tried to follow best practices for security.",

    "technical_deep": "Hmm, that's a good question. From what I understand, it works by... let me think. I know the basic principle involves... but I might not be entirely accurate on the implementation details. I'd probably need to look up the exact specifications to give you a complete answer. I know it's related to performance and optimization, but I haven't worked with the internals deeply enough to explain all the edge cases.",

    "problem_solving": "I would start by breaking down the problem into smaller parts. First, I'd identify the main requirements and constraints. Then I'd think about the data structures that would work best - probably an array or object depending on the use case. I'd write out the algorithm step by step, test it with a few examples, and then refine it. If there are performance concerns, I'd consider the time complexity, though I might need to review Big O notation to optimize it further.",

    "architecture": "For scalability, I would use a microservices approach if the system is large enough to justify it. Otherwise, a well-structured monolith with clear separation of concerns works fine. I'd use load balancers to distribute traffic, caching for frequently accessed data, and database indexing for faster queries. I know horizontal scaling is better than vertical, though I haven't personally implemented auto-scaling in production yet.",

    "testing": "I write unit tests for core functions and integration tests for API endpoints. I'm familiar with Jest for JavaScript testing. I try to cover happy paths and error cases, but I'll admit my test coverage isn't always at 100%. I know about TDD and mocking dependencies, but in practice, I sometimes write tests after the code is working rather than before.",

    "default": "That's a good question. Based on what I know, I think the answer involves considering multiple factors. I'd approach it by analyzing the requirements first, then looking at similar examples I've worked on. I might not know all the advanced details, but I'm confident I can figure it out with some research and experimentation. I'm always open to learning the best practices from more experienced developers."
}

async def type_naturally(page: Page, selector: str, text: str, delay_range=(50, 150)):
    """Type text with natural human-like delays"""
    element = page.locator(selector)
    await element.click()
    for char in text:
        await element.press_sequentially(char, delay=delay_range[0] + (hash(char) % (delay_range[1] - delay_range[0])))
        await asyncio.sleep(0.05 + (hash(char) % 10) / 100)

async def wait_for_question(page: Page, timeout=30000):
    """Wait for interviewer to finish speaking/asking question"""
    # Look for the question text to appear
    try:
        await page.wait_for_selector('[data-testid="current-question"]', timeout=timeout, state='visible')
        return True
    except:
        # Fallback: wait for recording indicator or mic button
        await asyncio.sleep(2)
        return True

async def select_response_for_question(question_text: str) -> str:
    """Select appropriate intermediate-level response based on question content"""
    question_lower = question_text.lower()

    if any(word in question_lower for word in ['introduce', 'yourself', 'background', 'tell me about']):
        return INTERMEDIATE_RESPONSES['introduce']
    elif any(word in question_lower for word in ['project', 'built', 'developed', 'application']):
        return INTERMEDIATE_RESPONSES['explain_project']
    elif any(word in question_lower for word in ['test', 'testing', 'quality', 'qa']):
        return INTERMEDIATE_RESPONSES['testing']
    elif any(word in question_lower for word in ['scale', 'architecture', 'design', 'system']):
        return INTERMEDIATE_RESPONSES['architecture']
    elif any(word in question_lower for word in ['algorithm', 'solve', 'problem', 'approach']):
        return INTERMEDIATE_RESPONSES['problem_solving']
    elif any(word in question_lower for word in ['deep', 'explain how', 'under the hood', 'internal']):
        return INTERMEDIATE_RESPONSES['technical_deep']
    elif any(word in question_lower for word in ['experience', 'used', 'familiar', 'know']):
        return INTERMEDIATE_RESPONSES['technical_general']
    else:
        return INTERMEDIATE_RESPONSES['default']

async def run_interview_automation():
    """Main automation function"""
    print("🚀 Starting Live Browser Sandbox Test...")
    print(f"📄 Resume: {RESUME_PATH}")
    print(f"🔗 Base URL: {BASE_URL}/?sandbox=true")
    print(f"👤 Login: {LOGIN_EMAIL}")
    print()

    if not RESUME_PATH.exists():
        raise FileNotFoundError(f"Resume not found: {RESUME_PATH}")

    async with async_playwright() as p:
        # Launch browser in headed mode so user can watch
        print("🌐 Launching browser (headed mode)...")
        browser = await p.chromium.launch(headless=False, slow_mo=500)
        context = await browser.new_context(
            viewport={'width': 1920, 'height': 1080},
            permissions=['microphone']
        )
        page = await context.new_page()

        try:
            # Navigate to sandbox mode
            print(f"📍 Navigating to {BASE_URL}/?sandbox=true")
            await page.goto(f"{BASE_URL}/?sandbox=true")
            await page.wait_for_load_state('networkidle')

            # Login
            print(f"🔐 Logging in as {LOGIN_EMAIL}...")
            await page.fill('input[type="email"]', LOGIN_EMAIL)
            await page.fill('input[type="password"]', LOGIN_PASSWORD)
            await page.click('button[type="submit"]')
            await page.wait_for_load_state('networkidle')
            await asyncio.sleep(2)

            # Navigate to interview (look for "Start Interview" or similar button)
            print("🎯 Looking for interview start button...")
            # Try multiple possible selectors for starting interview
            interview_selectors = [
                'button:has-text("Start Interview")',
                'button:has-text("Mock Interview")',
                'button:has-text("Practice")',
                'a:has-text("Interview")'
            ]

            for selector in interview_selectors:
                try:
                    button = page.locator(selector).first
                    if await button.is_visible():
                        print(f"✅ Found: {selector}")
                        await button.click()
                        await asyncio.sleep(2)
                        break
                except:
                    continue

            # Look for resume upload if present
            print("📤 Checking for resume upload option...")
            try:
                upload_input = page.locator('input[type="file"]')
                if await upload_input.count() > 0:
                    print(f"📎 Uploading resume: {RESUME_PATH.name}")
                    await upload_input.set_input_files(str(RESUME_PATH))
                    await asyncio.sleep(1)
            except Exception as e:
                print(f"⚠️  Resume upload not found or failed: {e}")

            # Start the interview session
            print("▶️  Starting 3-minute interview session...")
            start_buttons = [
                'button:has-text("Start")',
                'button:has-text("Begin")',
                'button:has-text("Go")'
            ]

            for selector in start_buttons:
                try:
                    button = page.locator(selector).first
                    if await button.is_visible():
                        await button.click()
                        print(f"✅ Clicked: {selector}")
                        await asyncio.sleep(2)
                        break
                except:
                    continue

            # Verify Testing Sidebar is visible
            print("🔍 Checking for Testing Sidebar...")
            try:
                sidebar = page.locator('text=Test Inspector')
                if await sidebar.is_visible():
                    print("✅ Testing Sidebar is visible (sandbox mode active)")
                else:
                    print("⚠️  Testing Sidebar not visible - clicking to open...")
                    toggle_button = page.locator('button:has-text("Test Inspector")')
                    await toggle_button.click()
            except:
                print("⚠️  Could not verify Testing Sidebar")

            # Main interview loop - answer questions as they come
            print("\n🎙️  Starting interview turns (intermediate graduate persona)...\n")
            turn_count = 0
            max_turns = 10  # Safety limit
            start_time = time.time()
            interview_duration = 180  # 3 minutes

            while turn_count < max_turns and (time.time() - start_time) < interview_duration:
                turn_count += 1
                print(f"=== Turn {turn_count} ===")

                # Wait for question to appear
                await asyncio.sleep(3)  # Give AI time to generate question

                # Try to extract question text from UI
                question_text = "general technical question"
                try:
                    question_elem = page.locator('[data-testid="current-question"]')
                    if await question_elem.count() > 0:
                        question_text = await question_elem.first.text_content()
                        print(f"❓ Question: {question_text[:100]}...")
                except:
                    # Fallback: look for any visible question text
                    try:
                        all_text = await page.locator('body').text_content()
                        # Try to extract question (heuristic)
                        if '?' in all_text:
                            sentences = all_text.split('?')
                            for sentence in sentences:
                                if len(sentence) > 20 and len(sentence) < 500:
                                    question_text = sentence + '?'
                                    break
                    except:
                        pass

                # Select appropriate intermediate-level response
                response = await select_response_for_question(question_text)
                print(f"💬 Answering (persona: intermediate graduate, ~65-78% target)...")
                print(f"   {response[:80]}...")

                # Look for answer input (text area or microphone)
                # First, check if we need to click mic button
                try:
                    mic_button = page.locator('button[aria-label="Start Recording"]')
                    if await mic_button.count() > 0 and await mic_button.is_visible():
                        await mic_button.click()
                        await asyncio.sleep(0.5)
                except:
                    pass

                # Type answer if text input is available
                try:
                    answer_input = page.locator('textarea, input[type="text"]').last
                    if await answer_input.count() > 0 and await answer_input.is_visible():
                        await type_naturally(page, 'textarea, input[type="text"]', response)

                        # Submit answer
                        submit_buttons = [
                            'button:has-text("Submit")',
                            'button:has-text("Send")',
                            'button:has-text("Next")'
                        ]
                        for selector in submit_buttons:
                            try:
                                btn = page.locator(selector).first
                                if await btn.is_visible():
                                    await btn.click()
                                    print("✅ Answer submitted")
                                    break
                            except:
                                continue
                except Exception as e:
                    print(f"⚠️  Could not type answer: {e}")

                # Wait for processing
                await asyncio.sleep(5)

                # Check if interview is complete
                try:
                    complete_text = await page.locator('text=/interview complete|session complete|thank you/i').count()
                    if complete_text > 0:
                        print("🎉 Interview completed!")
                        break
                except:
                    pass

                # Check sidebar timer
                try:
                    timer_text = await page.locator('text=/0:[0-5][0-9]|[0-2]:[0-5][0-9]/').text_content()
                    if timer_text:
                        print(f"⏱️  Time remaining: {timer_text}")
                except:
                    pass

            # Wait for final report
            print("\n⏳ Waiting for final report generation...")
            await asyncio.sleep(10)

            # Capture final state
            print("\n📸 Capturing final test results...")

            # Screenshot
            screenshot_path = Path(__file__).parent / f"sandbox_test_screenshot_{int(time.time())}.png"
            await page.screenshot(path=str(screenshot_path), full_page=True)
            print(f"📷 Screenshot saved: {screenshot_path.name}")

            # Try to extract test results from sidebar
            test_results = {
                "turns_completed": turn_count,
                "questions_asked": [],
                "answers_given": [],
                "scores": []
            }

            try:
                # Extract Q&A from sidebar
                qa_elements = await page.locator('[class*="turn"], [class*="transcript"]').all()
                print(f"\n📊 Extracted {len(qa_elements)} Q&A entries from sidebar")
            except:
                print("⚠️  Could not extract detailed Q&A from sidebar")

            print("\n✅ Sandbox test automation complete!")
            print(f"🕐 Total runtime: {int(time.time() - start_time)}s")
            print("\n👀 Browser will remain open for 30 seconds for manual inspection...")
            await asyncio.sleep(30)

        except Exception as e:
            print(f"\n❌ Automation error: {e}")
            import traceback
            traceback.print_exc()

            # Keep browser open on error
            print("\n🔍 Browser will remain open for debugging...")
            await asyncio.sleep(60)

        finally:
            await browser.close()
            print("🏁 Browser closed")

if __name__ == "__main__":
    print("=" * 70)
    print(" AI Interview Sandbox Test - Browser Automation")
    print("=" * 70)
    asyncio.run(run_interview_automation())
