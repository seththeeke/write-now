# Runbook: Register a Domain

Status: Runbook. Steps 1, 2 and 4 belong to the owner, because they cost money and need personal contact details. An agent runs steps 3 and 5 to 8, confirming before each mutating command.

Until a domain is configured, each stage serves from its default CloudFront and API Gateway URLs. Adding a domain changes configuration only; the CDK app attaches it (`docs/standards/aws.md` section 12).

## 1. Choose and Check

1. Check availability: `aws route53domains check-domain-availability --domain-name <domain> --profile <profile> --region us-east-1`. The Route 53 Domains API answers only in `us-east-1`.
2. Check the price: `aws route53domains list-prices --tld <tld> --profile <profile> --region us-east-1`. Registration is charged immediately and is not refundable.

## 2. Register (Owner)

1. Route 53 console, Domains, Registered domains, Register domains. Search the name, select it, and choose a duration of one year with auto-renew on.
2. Enter the registrant contact details and turn privacy protection on.
3. Submit. Route 53 creates a public hosted zone for the domain automatically.
4. Within 15 days, open the verification email ICANN sends to the registrant address, or the domain is suspended.
5. Registration takes from minutes to a few hours. Track it: `aws route53domains list-operations --profile <profile> --region us-east-1`.

## 3. Find the Hosted Zone

1. `aws route53 list-hosted-zones-by-name --dns-name <domain> --max-items 1 --profile <profile> --query "HostedZones[0].[Name,Id]" --output text`
2. The id is the part after `/hostedzone/`, for example `Z0123456789ABCDEFGHIJ`.
3. Check the zone answers: `dig NS <domain> +short` lists four `awsdns` name servers.

## 4. A Domain Registered Elsewhere (Owner)

1. Create a hosted zone (mutating; confirm first): `aws route53 create-hosted-zone --name <domain> --caller-reference <date-time> --profile <profile>`.
2. At the current registrar, replace the domain's name servers with the four from the new zone's `DelegationSet`.
3. Wait until `dig NS <domain> +short` returns the Route 53 name servers, then continue with step 5.

## 5. Configure the Project

1. `npm run configure -- --domain <domain> --hosted-zone-id <id>`
2. `npm run check`, then commit: `[chore] - Set domain <domain>`.

## 6. What the CDK App Adds

| Stage | Site | API |
|---|---|---|
| Prod | `<domain>` | `api.<domain>` |
| Test | `test.<domain>` | `api.test.<domain>` |

1. A DNS-validated ACM certificate per consumer, created in `us-east-1` by the construct that owns it.
2. CloudFront aliases and an API Gateway custom domain, each with `A` and `AAAA` alias records in the hosted zone.
3. CORS origins, Cognito callback URLs and the stage `config.json` list the custom domain and keep the default URLs.
4. When the project sends email, an SES domain identity for the domain becomes the Cognito and application sender.

When the CDK app does not yet have the domain constructs, add them as a leg (`DOM-1`) with unit tests for both branches, with and without a domain.

## 7. Deploy and Verify

1. Ship through the pipeline (`docs/playbooks/ship-and-verify.md`). The first deploy waits on certificate validation, usually a few minutes on a Route 53 zone. CloudFront then takes 5 to 15 minutes to update; the default URLs keep working meanwhile.
2. Verify Test: `curl -fsS https://test.<domain>/health` returns the page and `curl -fsS https://api.test.<domain>/v1/health` returns `{"status":"OK","stage":"Test"}`.
3. Verify Prod the same way at `https://<domain>` and `https://api.<domain>`.

## 8. Clients

1. The web app reads its API URL from the stage `config.json`, so it needs no change.
2. The mobile app's `Config/Debug.xcconfig` and `Config/Release.xcconfig` set `API_BASE_URL` to `https:/$()/api.test.<domain>` and `https:/$()/api.<domain>`; ship a new build.
