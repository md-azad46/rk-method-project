# Numerical Runge Kutta Learning Platform

Final smart website version for Euler, RK2 and RK4 numerical ODE methods.

## Included methods

- Euler Method
- RK2 Heun Method
- RK2 Midpoint Method
- RK2 Ralston Method
- Classical RK4 Method

## Latest fixes

- Theme button uses one fixed icon only: 🌙. No White mode or Dark mode text.
- Examples are placed first on every method page.
- Clicking an example loads the values; press Calculate to display the full solution.
- Opening a method page does not auto-solve until the user clicks an example or Calculate.
- Theory page redesigned as a smart book-style website page with full sections for every method.
- Exact solution curve, method curve and error curve remain dynamic and clickable.

## Run locally

1. Unzip the project.
2. Open `index.html` in a browser.
3. Use the navbar to open Euler, RK2 variants or RK4.
4. Click any example to load values, then press Calculate to solve.

Plotly CDN is used for graphs, so keep internet enabled for full graph rendering.


Latest update:
- Added Taylor Series Method as a separate navbar method page.
- Added comparison graphs: current method vs older Euler method.
- Added improvement percentage cards showing how much better the current method is than Euler by final error and max error.
- Added Facebook, Instagram, LinkedIn and Twitter/X social links to footer and contact page.


## Latest clean navbar update

- Theory is no longer displayed as a main navbar item.
- Theory is still available as a separate page: `learn.html`.
- The Home page `Learn Theory` button opens that separate theory page.
- Theme toggle now uses only one icon symbol: 🌙. Clicking the icon changes the theme.
- Duplicate/light+dark symbol display issue has been fixed globally.

## Contact Form Setup

The contact form now uses a FormSubmit AJAX endpoint in `contact.html`. On the first real submission, FormSubmit may send an activation/confirmation email to azadcse14716@gmail.com. After confirming it, future messages will be delivered to that inbox.

The theme toggle uses a single fixed moon icon and an early `<head>` theme loader script to prevent the two-icon / mode-flicker issue.


## Latest update
- Added a full smart About page with Educational Mission, Technical Stack, Academic Context, learning workflow, and method map.
- About page now explains Euler, Taylor Series, RK2 variants, and RK4 for new users.


## Python Implementation Page

Open `python.html` from the homepage button named **Python Implementation**. It includes runnable Python implementations for Euler, Taylor Series, RK2 Heun, RK2 Midpoint, RK2 Ralston, and RK4. The browser runner uses Pyodide CDN, so internet is required for running Python code inside the page.


## Python Implementation Page Fix

The `python.html` page now runs every method through Pyodide and generates Plotly graphs after clicking **Run Code**. It supports Euler, Taylor Series, RK2 Heun, RK2 Midpoint, RK2 Ralston, RK4, and Compare All Methods. Internet is required for Pyodide and Plotly CDN.

- Founder credit added to the footer: MD. Azad — CSE Student, University of Barishal.
