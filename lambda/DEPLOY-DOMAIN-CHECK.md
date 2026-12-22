# Deploying the free domain check Lambda

`lambda/domain-check.js` backs the website certificate and HTTPS rows of
https://www.compliance365.com.au/check-your-domain/. SPF, DMARC and DKIM are
looked up in the visitor's browser and never reach this function. Until this is
deployed the page still works and says the website certificate check is not
switched on.

It holds no secret and calls no paid service. It does cost a little Lambda time
per check, so the limits in step 5 matter.

## 1. Deploy

1. New Lambda function, Node.js 22.x or later, region `ap-southeast-2`.
2. Paste `domain-check.js` as `index.mjs`. Handler `index.handler`.
3. No environment variables. No IAM permissions beyond basic logging.
4. Configuration, General configuration: Timeout **15 sec**, memory 256 MB.
   Do not put the function in a VPC (it must reach the public internet, and
   keeping it out of a VPC also keeps it away from internal addresses).
5. **Limits (this is the real abuse control):** API Gateway HTTP API trigger,
   `GET /domain-check`. On the route or stage set throttling to a rate of 2
   requests per second and burst 5. Set reserved concurrency on the function to 5 if the account allows it. A new AWS account has a total Lambda concurrency limit of 10 and AWS will not let you reserve any of it; request an increase to 1000 in Service Quotas (Lambda, Concurrent executions) and reserve 5 once approved. Until then the stage throttle is the control. Tested live on 22 Dec 2026: 14 simultaneous checks gave 11 answers and 3 refusals (429) at rate 2, burst 5.
   The function also refuses more than 8 checks a minute from one address and
   caches each domain for 10 minutes, but those counters are per warm container,
   so they are a courtesy and not the control.
6. CORS on the route: Allow-Origin `https://www.compliance365.com.au`, Allow-Methods
   `GET, OPTIONS`. See [CORS.md](CORS.md): once the gateway handles CORS it
   strips the Lambda's own headers.

## 2. Point the page at it

In `src/pages/check-your-domain.astro` replace the `REPLACE_ME` URL in
`CERT_API_URL` with the route's invoke URL. The CSP already allows
`https://*.execute-api.ap-southeast-2.amazonaws.com`.

## 3. What it does and does not do

- Accepts only a public hostname. Refuses IP addresses, ports, single-label and
  internal-looking names.
- Resolves the name itself. If any resolved address is loopback, private,
  link-local (including 169.254.169.254), carrier-grade NAT, multicast or
  reserved, it connects to nothing. It then connects to the resolved address, not
  the name, so DNS cannot change between the check and the connection.
- Ports 443 and 80 only. Reads redirects but never follows them. Reads at most
  16 KB of headers, and returns only the fixed fields in the response, never
  page content.
- Stores nothing and does not log the domain.

## 4. Test after deploying

    curl -s -H 'Origin: https://www.compliance365.com.au' \
      'https://<id>.execute-api.ap-southeast-2.amazonaws.com/domain-check?domain=compliance365.com.au'

Expect `https.authorized: true`. Then check that `?domain=localhost`,
`?domain=127.0.0.1` and a name you point at 10.0.0.1 each return an error, and
open the page in a browser to confirm CORS.
