"use client";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import LegalLinks from "@/components/LegalLinks";

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: "#F4F2EC" }}>
      <Navbar />

      <div className="max-w-2xl mx-auto w-full px-4 py-10">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-950 tracking-tight">Terms of Service</h1>
          <p className="text-sm text-gray-500 mt-1">Last updated: December 31, 2026</p>
        </div>

        <div className="bg-white rounded-2xl border border-black/[0.06] shadow-sm p-7 space-y-6 text-sm text-gray-700 leading-relaxed">
          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">1. Acceptance of Terms</h2>
            <p className="mt-2">
              These Terms are an agreement between you and the operators of Nestco (&quot;Nestco&quot;, &quot;we&quot;, &quot;us&quot;). By creating an account or using Nestco (&quot;the Platform&quot;), you agree to them. If you do not agree, do not use the Platform.
            </p>
            <p className="mt-2">
              We may update these Terms. We will change the date above, and we will tell account holders by email or on the Platform before an important change takes effect. Changes do not apply to disputes that arose before them.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">2. Eligibility</h2>
            <p>
              Nestco is intended for currently enrolled students at the University of California, Berkeley. By using the Platform, you represent that you are at least 18 years old and are a current UC Berkeley student or affiliate.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">3. The Platform</h2>
            <p className="mt-2">
              Nestco is a free website where students post and find sublets. Nestco is not a landlord, tenant, property manager, real estate broker or agent, or a party to any lease, sublease or payment. We do not own, inspect, manage or control any property, and we do not collect or hold rent or deposits.
            </p>
            <p className="mt-2">
              A .edu email address only shows that someone could open an email sent to it. We do not run background checks or confirm anyone&apos;s identity, enrollment, or right to rent out a place.
            </p>
            <p className="mt-2">
              Nestco is an independent project. It is not affiliated with, sponsored by, or endorsed by the University of California or any other school.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">4. If You Post a Listing</h2>
            <p className="mt-2">
              By posting a listing, you confirm that:
            </p>
            <ul className="list-disc list-outside pl-5 mt-2 space-y-1 text-gray-600">
              <li>You have the legal right to sublet the property, including any permission you need from your landlord or property manager.</li>
              <li>Everything in your listing is accurate and not misleading.</li>
              <li>Your listing follows all laws that apply to it, including fair housing, rent control and local subletting rules.</li>
              <li>You wrote or took the text and photos you post, or have permission to use them.</li>
            </ul>
            <p className="mt-2">
              We do not check lease terms, landlord permission, or whether a sublease is legal. If your lease does not allow subletting, you are responsible for the consequences of listing it.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">5. If You Are Looking for a Place</h2>
            <p className="mt-2">
              We do not guarantee that any listing is real, accurate, safe, available or legal. Before you agree to anything, see the place in person or by live video, confirm the lister has the right to sublet it, and get the agreement in writing. Do not send money to someone you have not met for a place you have not seen.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">6. Your Dealings With Other Users</h2>
            <p className="mt-2">
              Agreements, payments and disputes are between you and the other people involved. You are responsible for deciding whom to deal with and for your own safety when meeting someone or visiting a place.
            </p>
            <p className="mt-2">
              To the extent the law allows, you release Nestco and its operators from claims and damages arising out of disputes between you and other users, landlords or roommates. You also waive California Civil Code section 1542, which says: &quot;A general release does not extend to claims that the creditor or releasing party does not know or suspect to exist in his or her favor at the time of executing the release and that, if known by him or her, would have materially affected his or her settlement with the debtor or released party.&quot;
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">7. Fair Housing</h2>
            <p className="mt-2">
              You must follow the federal Fair Housing Act and California fair housing law. Listings and messages may not discriminate because of race, color, religion, sex, gender, gender identity or expression, sexual orientation, marital or familial status, national origin, ancestry, disability, medical condition, genetic information, source of income, veteran or military status, citizenship, immigration status, primary language, age, or any other protected characteristic.
            </p>
            <p className="mt-2">
              The law allows a narrow exception for sex when people will share living areas in the same home. For that reason, a gender preference can only be set for a private or shared room, never for a whole unit. We remove listings that break these rules.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">8. Your Content</h2>
            <p className="mt-2">
              You keep ownership of what you post. You give us permission to store, display, resize and share it with other users for as long as it is on the Platform, only to run Nestco. You are responsible for what you post. We may remove content, but we do not review everything and have no duty to.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">9. Copyright Complaints</h2>
            <p className="mt-2">
              If you believe something on Nestco copies your work without permission, email <a href="mailto:support@nestco.ai" className="text-black underline underline-offset-2">support@nestco.ai</a> with: a description of the work, a link to the listing, your name and contact details, a statement that you believe in good faith the use is not authorized, a statement under penalty of perjury that your complaint is accurate and that you own the work or act for the owner, and your physical or electronic signature. We remove infringing content and close the accounts of repeat infringers.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">10. AI Features</h2>
            <p className="mt-2">
              Nestco uses artificial intelligence to match housing requests with listings and to fill in listing details from text you paste. It makes mistakes. Check the details before you publish a listing or rely on a match.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">11. Prohibited Conduct</h2>
            <p className="mt-2">
              You agree not to:
            </p>
            <ul className="list-disc list-outside pl-5 mt-2 space-y-1 text-gray-600">
              <li>Post false, misleading or fraudulent listings, or ask for money for a place you cannot rent out.</li>
              <li>Harass, threaten or abuse anyone.</li>
              <li>Use the Platform for anything unlawful, or for spam or advertising.</li>
              <li>Collect other users&apos; information, or share it outside Nestco without their permission.</li>
              <li>Scrape or copy the Platform, or get around limits, security measures, blocks or suspensions.</li>
              <li>Impersonate anyone or misrepresent your connection to a person, school or property.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">12. Suspension and Termination</h2>
            <p className="mt-2">
              We may remove content, or suspend or close an account, if we believe someone broke these Terms, put others at risk, or created legal risk for Nestco. You can stop using Nestco at any time, and can ask us to delete your account by emailing <a href="mailto:support@nestco.ai" className="text-black underline underline-offset-2">support@nestco.ai</a>. Sections 6, 13, 14, 15 and 17 continue to apply afterward.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">13. No Warranties</h2>
            <p className="mt-2">
              NESTCO IS PROVIDED &quot;AS IS&quot; AND &quot;AS AVAILABLE&quot;. TO THE FULLEST EXTENT THE LAW ALLOWS, WE MAKE NO WARRANTIES, EXPRESS OR IMPLIED, INCLUDING WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NON-INFRINGEMENT. WE DO NOT PROMISE THAT THE PLATFORM WILL BE UNINTERRUPTED, SECURE OR FREE OF ERRORS, OR THAT ANY USER OR LISTING IS GENUINE.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">14. Limitation of Liability</h2>
            <p className="mt-2">
              TO THE FULLEST EXTENT THE LAW ALLOWS, NESTCO AND ITS OPERATORS ARE NOT LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL OR PUNITIVE DAMAGES, OR FOR LOST HOUSING, RENT, DEPOSITS, PROFITS OR DATA, OR FOR WHAT OTHER USERS DO. OUR TOTAL LIABILITY FOR ALL CLAIMS IS LIMITED TO THE GREATER OF $100 OR WHAT YOU PAID NESTCO IN THE 12 MONTHS BEFORE THE CLAIM.
            </p>
            <p className="mt-2">
              Nothing in these Terms limits liability that cannot be limited by law, such as liability for our own fraud, intentional misconduct or gross negligence.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">15. Indemnification</h2>
            <p className="mt-2">
              To the extent the law allows, you agree to defend and reimburse Nestco and its operators for claims, losses and reasonable legal fees that a third party brings because of your listing or other content, your breach of these Terms, your breach of a lease or law, or your dispute with another user or landlord. This does not cover losses caused by our own misconduct.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">16. Privacy</h2>
            <p className="mt-2">
              Our <Link href="/privacy" className="text-black underline underline-offset-2">Privacy Policy</Link> explains what we collect and who can see it.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">17. Governing Law and General Terms</h2>
            <p className="mt-2">
              California law governs these Terms. Disputes will be decided in the state courts of Alameda County, California, or the federal courts for the Northern District of California, except that either side may use small claims court where it qualifies. If you have a problem, please email us first so we can try to fix it.
            </p>
            <p className="mt-2">
              If part of these Terms cannot be enforced, the rest still applies. These Terms and the Privacy Policy are the whole agreement between you and Nestco. Our not enforcing a term is not a waiver of it.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-gray-900 mb-2">18. Contact</h2>
            <p className="mt-2">
              Questions about these Terms? Email <a href="mailto:support@nestco.ai" className="text-black underline underline-offset-2">support@nestco.ai</a>.
            </p>
          </section>
        </div>
        <LegalLinks />
      </div>
    </div>
  );
}
