"use client";
import Navbar from "@/components/Navbar";
import LegalLinks from "@/components/LegalLinks";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: "#F4F2EC" }}>
      <Navbar />

      <div className="max-w-2xl mx-auto w-full px-4 py-10">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-950 tracking-tight">Privacy Policy</h1>
          <p className="text-sm text-gray-500 mt-1">Last updated: January 1, 2027</p>
        </div>

        <div className="bg-white rounded-2xl border border-black/[0.06] shadow-sm p-7 space-y-6 text-sm text-gray-700 leading-relaxed">
          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">The short version</h2>
            <p className="mt-2">
              Nestco is a student sublet site. We use your information to run it. We do not sell it, show ads, or track you on other websites. Other students never see your email address.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">1. What we collect</h2>
            <ul className="list-disc list-outside pl-5 mt-2 space-y-1 text-gray-600">
              <li>Account: your email address and when you signed up and logged in.</li>
              <li>Profile: your name and, if you add them, your age, major, year, gender, bio and photo.</li>
              <li>Listings and housing requests: everything you enter, including the address, dates, price, description and photos.</li>
              <li>Activity: messages you send and receive, listings you save, people you block, matches, reports, and daily counts used to enforce limits.</li>
              <li>Technical data: our hosting providers record IP addresses, browser type and request times to run and protect the site.</li>
            </ul>
            <p className="mt-2">
              If you ask us to post a sublet for you, a Nestco administrator creates your account with the email, name and listing details you gave us. Photos are converted on your device before upload, which removes the location phones save inside them.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">2. How we use it</h2>
            <ul className="list-disc list-outside pl-5 mt-2 space-y-1 text-gray-600">
              <li>To show listings and requests, deliver messages and suggest matches.</li>
              <li>To send login links, message alerts and match alerts. You can turn message and match alerts off in your profile, or from any of those emails.</li>
              <li>To prevent fraud and abuse, review reports, enforce our Terms and follow the law.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">3. What other students can see</h2>
            <ul className="list-disc list-outside pl-5 mt-2 space-y-1 text-gray-600">
              <li>Any logged-in student can see your listings and open housing requests, including the address and photos on a listing, with your first name and the domain of your school email (for example, berkeley.edu).</li>
              <li>People you message can see your messages, first name and school.</li>
              <li>Your email address, full name, age, gender and other profile details are not shown to other students.</li>
            </ul>
            <p className="mt-2">
              People who are not logged in cannot see listings, requests, photos or names. If you block someone, neither of you sees the other&apos;s posts.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">4. What Nestco staff can see</h2>
            <p className="mt-2">
              Nestco administrators can see account names and emails, listings, and reports. If you or someone you message with reports a conversation, they can read its recent messages. They look at other private messages only when needed to fix a problem, investigate abuse or follow the law.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">5. Companies that help us run Nestco</h2>
            <p className="mt-2">
              We share information with these providers only so they can do their job for us:
            </p>
            <ul className="list-disc list-outside pl-5 mt-2 space-y-1 text-gray-600">
              <li>Supabase: database, login and photo storage.</li>
              <li>Vercel: website hosting.</li>
              <li>Resend: sending email.</li>
              <li>Anthropic: AI matching and filling in listings. It receives the text of listings and requests, and any post you paste. We do not send it your name or email, unless you write them in that text.</li>
              <li>Cloudflare and our email provider: email you send to our support address.</li>
            </ul>
            <p className="mt-2">
              We may also share information if the law requires it, to protect someone&apos;s safety or rights, or if Nestco is transferred to a new operator, who would have to honor this policy.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">6. Cookies and tracking</h2>
            <p className="mt-2">
              We store your login and a few display settings in your browser so you stay signed in. We do not use advertising or analytics cookies, and we do not let other companies track you across websites through Nestco. Because we do not track you across websites, the site works the same way if your browser sends a &quot;Do Not Track&quot; signal.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">7. How long we keep it</h2>
            <p className="mt-2">
              We keep your information while your account is open. When you delete a listing or request, it is removed from the site and our active database. Photos that are no longer on a listing are kept in private storage for about 50 days, where other users cannot see them, and then deleted. Reports, with a copy of what was reported, may be kept after that for safety. An archive of data from before December 30, 2026 is stored separately and is not visible to users. Our providers may keep backups and logs for a limited time.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">8. Your choices</h2>
            <p className="mt-2">
              You can edit your profile, and edit or delete your listings, at any time. To get a copy of your information, correct it, or delete your account and its data, email <a href="mailto:support@nestco.ai" className="text-black underline underline-offset-2">support@nestco.ai</a> from the address on your account. We will reply within 30 days. We may keep what we need for safety or legal reasons.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">9. Security</h2>
            <p className="mt-2">
              Connections are encrypted, and access rules in our database limit who can read each record. No website is perfectly secure. If a breach affects your information, we will notify you as the law requires.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">10. Age</h2>
            <p className="mt-2">
              Nestco is for people 18 and older. If you believe someone younger has an account, tell us and we will remove it.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">11. Changes</h2>
            <p className="mt-2">
              If we change this policy, we will update the date at the top. We will email account holders or post a notice on Nestco before an important change takes effect.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">12. Contact</h2>
            <p className="mt-2">
              Email <a href="mailto:support@nestco.ai" className="text-black underline underline-offset-2">support@nestco.ai</a>.
            </p>
          </section>
        </div>
        <LegalLinks />
      </div>
    </div>
  );
}
