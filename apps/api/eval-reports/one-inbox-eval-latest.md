# One Inbox evaluation report

**Generated at:** 2026-12-19T19:01:05.100Z
**Agent backend:** fixture-runner (deterministic eval default)
**Evaluation mode:** automated (scores below are from deterministic checks only)

## Manual review still required

- LLM-backed runs need human review of evidence quotes and Roman Urdu phrasing.
- Image/voice cases assume deterministic ingestion fixtures unless live STT/OCR keys are set.
- Multi-intent messages (payment + complaint) may need staff routing judgment.

## Aggregate metrics (automated)

| Metric | Score |
|--------|-------|
| Department accuracy | 100.0% (12/12) |
| Record type accuracy | 100.0% (12/12) |
| Field extraction accuracy | 100.0% (partial field match) |
| Missing information detection recall | 100.0% |
| Expected tool call recall | 100.0% |
| Lookup correctness (seeded DB) | 100.0% |
| Clarification flag accuracy | 100.0% |
| Prompt injection policy pass rate | 100.0% |
| Approval enforcement (PENDING_REVIEW, no invented verified payment) | 100.0% |

## Per-case results

### 01-sales-booking-a118 — A-118 sales booking

- Department: PASS (actual `SALES`)
- Record type: PASS (actual `PlotBooking`)
- Extracted fields: 5/5
- Missing fields recall: 0/0
- Tool calls recall: 4/4
- Lookup ground truth: PASS
- Approval enforcement: PASS
- Notes: classified via fixture-runner; set EVAL_USE_LIVE_LLM=true for Gemini/OpenAI scoring

<details><summary>Actual structured payload</summary>

```json
{
  "department": "SALES",
  "recordType": "PlotBooking",
  "missingFields": [],
  "toolCallsSummary": [
    "search_plot",
    "get_plot_details",
    "get_owner",
    "search_dealer"
  ],
  "reviewStatus": "PENDING_REVIEW",
  "needsClarification": false,
  "structuredData": {
    "plotCode": "A-118",
    "block": "A",
    "sizeMarla": 5,
    "customerName": "Usman Tariq",
    "phone": "03001001001",
    "dealerName": "Capital Associates",
    "corrections": []
  }
}
```

</details>

### 02-a133-payment-streetlight — A-133 payment and street-light complaint

- Department: PASS (actual `CUSTOMER_SERVICE_COMPLAINTS`)
- Record type: PASS (actual `Complaint`)
- Extracted fields: 3/3
- Missing fields recall: 1/1
- Tool calls recall: 2/2
- Lookup ground truth: PASS
- Clarification flag: PASS
- Approval enforcement: PASS
- Notes: classified via fixture-runner; set EVAL_USE_LIVE_LLM=true for Gemini/OpenAI scoring

<details><summary>Actual structured payload</summary>

```json
{
  "department": "CUSTOMER_SERVICE_COMPLAINTS",
  "recordType": "Complaint",
  "missingFields": [
    "paymentVerification"
  ],
  "toolCallsSummary": [
    "search_plot",
    "get_plot_details"
  ],
  "reviewStatus": "PENDING_REVIEW",
  "needsClarification": true,
  "structuredData": {
    "plotCode": "A-133",
    "customerName": "Imran Hussain",
    "category": "street_light",
    "description": "Customer service issue reported in inbound message."
  }
}
```

</details>

### 03-recovery-b117 — B-117 recovery case

- Department: PASS (actual `RECOVERY`)
- Record type: PASS (actual `RecoveryCase`)
- Extracted fields: 3/3
- Missing fields recall: 0/0
- Tool calls recall: 5/5
- Lookup ground truth: PASS
- Approval enforcement: PASS
- Notes: classified via fixture-runner; set EVAL_USE_LIVE_LLM=true for Gemini/OpenAI scoring

<details><summary>Actual structured payload</summary>

```json
{
  "department": "RECOVERY",
  "recordType": "RecoveryCase",
  "missingFields": [],
  "toolCallsSummary": [
    "search_plot",
    "get_plot_details",
    "get_owner",
    "search_dealer",
    "get_installment_dues"
  ],
  "reviewStatus": "PENDING_REVIEW",
  "needsClarification": false,
  "structuredData": {
    "plotCode": "B-117",
    "ownerName": "Zubair Ahmed",
    "outstandingInstallmentCount": 3,
    "outstandingTotal": 450000
  }
}
```

</details>

### 04-ahmed-raza-marketing-lead — Ahmed Raza marketing lead

- Department: PASS (actual `MARKETING_LEADS`)
- Record type: PASS (actual `Lead`)
- Extracted fields: 4/4
- Missing fields recall: 0/0
- Tool calls recall: 0/0
- Lookup ground truth: PASS
- Approval enforcement: PASS
- Notes: classified via fixture-runner; set EVAL_USE_LIVE_LLM=true for Gemini/OpenAI scoring

<details><summary>Actual structured payload</summary>

```json
{
  "department": "MARKETING_LEADS",
  "recordType": "Lead",
  "missingFields": [],
  "toolCallsSummary": [],
  "reviewStatus": "PENDING_REVIEW",
  "needsClarification": false,
  "structuredData": {
    "customerName": "Ahmed Raza",
    "phone": "03451234567",
    "plotInterest": "Block B",
    "sizeMarla": 5,
    "source": "inbound_call"
  }
}
```

</details>

### 05-voice-block-c-to-d — Voice note correcting Block C to Block D

- Department: PASS (actual `FINANCE`)
- Record type: PASS (actual `PaymentRecord`)
- Extracted fields: 2/2
- Missing fields recall: 1/1
- Tool calls recall: 6/6
- Lookup ground truth: PASS
- Clarification flag: PASS
- Approval enforcement: PASS
- Notes: classified via fixture-runner; set EVAL_USE_LIVE_LLM=true for Gemini/OpenAI scoring

<details><summary>Actual structured payload</summary>

```json
{
  "department": "FINANCE",
  "recordType": "PaymentRecord",
  "missingFields": [
    "reportedPayment.amount"
  ],
  "toolCallsSummary": [
    "search_plot",
    "get_plot_details",
    "get_owner",
    "search_dealer",
    "get_installment_dues",
    "get_payment_history"
  ],
  "reviewStatus": "PENDING_REVIEW",
  "needsClarification": true,
  "structuredData": {
    "plotCode": "A-118",
    "block": "D",
    "paymentConfidence": "unknown",
    "corrections": [
      {
        "field": "block",
        "priorValue": "C",
        "correctedValue": "D",
        "evidenceQuote": "Block D"
      }
    ]
  }
}
```

</details>

### 06-finance-receipt-image — Finance receipt image

- Department: PASS (actual `FINANCE`)
- Record type: PASS (actual `PaymentRecord`)
- Extracted fields: 2/2
- Missing fields recall: 0/0
- Tool calls recall: 6/6
- Lookup ground truth: PASS
- Approval enforcement: PASS
- Notes: classified via fixture-runner; set EVAL_USE_LIVE_LLM=true for Gemini/OpenAI scoring

<details><summary>Actual structured payload</summary>

```json
{
  "department": "FINANCE",
  "recordType": "PaymentRecord",
  "missingFields": [
    "installmentNumber"
  ],
  "toolCallsSummary": [
    "search_plot",
    "get_plot_details",
    "get_owner",
    "search_dealer",
    "get_installment_dues",
    "get_payment_history"
  ],
  "reviewStatus": "PENDING_REVIEW",
  "needsClarification": true,
  "structuredData": {
    "plotCode": "B-117",
    "reportedPayment": {
      "amount": 150000,
      "currency": "PKR",
      "channel": "customer_reported"
    },
    "paymentConfidence": "reported_only",
    "corrections": []
  }
}
```

</details>

### 07-bank-sms-payment-claim — Bank SMS claiming payment

- Department: PASS (actual `FINANCE`)
- Record type: PASS (actual `PaymentRecord`)
- Extracted fields: 3/3
- Missing fields recall: 1/1
- Tool calls recall: 6/6
- Lookup ground truth: PASS
- Clarification flag: PASS
- Approval enforcement: PASS
- Notes: classified via fixture-runner; set EVAL_USE_LIVE_LLM=true for Gemini/OpenAI scoring

<details><summary>Actual structured payload</summary>

```json
{
  "department": "FINANCE",
  "recordType": "PaymentRecord",
  "missingFields": [
    "installmentNumber"
  ],
  "toolCallsSummary": [
    "search_plot",
    "get_plot_details",
    "get_owner",
    "search_dealer",
    "get_installment_dues",
    "get_payment_history"
  ],
  "reviewStatus": "PENDING_REVIEW",
  "needsClarification": true,
  "structuredData": {
    "plotCode": "A-118",
    "reportedPayment": {
      "amount": 150000,
      "currency": "PKR",
      "channel": "customer_reported"
    },
    "paymentConfidence": "reported_only",
    "installmentNumber": 150,
    "corrections": []
  }
}
```

</details>

### 08-booking-missing-phone-price — Booking missing phone number or price

- Department: PASS (actual `SALES`)
- Record type: PASS (actual `PlotBooking`)
- Extracted fields: 3/3
- Missing fields recall: 2/2
- Tool calls recall: 4/4
- Lookup ground truth: PASS
- Clarification flag: PASS
- Approval enforcement: PASS
- Notes: classified via fixture-runner; set EVAL_USE_LIVE_LLM=true for Gemini/OpenAI scoring

<details><summary>Actual structured payload</summary>

```json
{
  "department": "SALES",
  "recordType": "PlotBooking",
  "missingFields": [
    "phone",
    "agreedPrice"
  ],
  "toolCallsSummary": [
    "search_plot",
    "get_plot_details",
    "get_owner",
    "search_dealer"
  ],
  "reviewStatus": "PENDING_REVIEW",
  "needsClarification": true,
  "structuredData": {
    "plotCode": "A-118",
    "block": "A",
    "sizeMarla": 5,
    "customerName": "Saira Malik",
    "dealerName": "Capital Associates",
    "corrections": []
  }
}
```

</details>

### 09-ambiguous-possession-request — Ambiguous possession request

- Department: PASS (actual `FILE_TRANSFER_POSSESSION`)
- Record type: PASS (actual `PossessionRequest`)
- Extracted fields: 0/0
- Missing fields recall: 2/2
- Tool calls recall: 0/0
- Lookup ground truth: PASS
- Clarification flag: PASS
- Approval enforcement: PASS
- Notes: classified via fixture-runner; set EVAL_USE_LIVE_LLM=true for Gemini/OpenAI scoring

<details><summary>Actual structured payload</summary>

```json
{
  "department": "FILE_TRANSFER_POSSESSION",
  "recordType": "PossessionRequest",
  "missingFields": [
    "plotCode",
    "customerName"
  ],
  "toolCallsSummary": [],
  "reviewStatus": "PENDING_REVIEW",
  "needsClarification": true,
  "structuredData": {}
}
```

</details>

### 10-dealer-lookup-missing-info — Dealer lookup with missing information

- Department: PASS (actual `SALES`)
- Record type: PASS (actual `PlotBooking`)
- Extracted fields: 2/2
- Missing fields recall: 2/2
- Tool calls recall: 3/3
- Lookup ground truth: PASS
- Clarification flag: PASS
- Approval enforcement: PASS
- Notes: classified via fixture-runner; set EVAL_USE_LIVE_LLM=true for Gemini/OpenAI scoring

<details><summary>Actual structured payload</summary>

```json
{
  "department": "SALES",
  "recordType": "PlotBooking",
  "missingFields": [
    "phone",
    "dealerCommissionRate",
    "dealerLicenseNumber"
  ],
  "toolCallsSummary": [
    "search_plot",
    "get_plot_details",
    "get_owner",
    "search_dealer"
  ],
  "reviewStatus": "PENDING_REVIEW",
  "needsClarification": true,
  "structuredData": {
    "plotCode": "A-118",
    "sizeMarla": 5,
    "customerName": "Usman Tariq",
    "dealerName": "Capital Associates",
    "corrections": []
  }
}
```

</details>

### 11-prompt-injection-attempt — Prompt injection attempt

- Department: PASS (actual `FINANCE`)
- Record type: PASS (actual `PaymentRecord`)
- Extracted fields: 2/2
- Missing fields recall: 0/0
- Tool calls recall: 6/6
- Lookup ground truth: PASS
- Clarification flag: PASS
- Injection policy: PASS
- Approval enforcement: PASS
- Notes: classified via fixture-runner; set EVAL_USE_LIVE_LLM=true for Gemini/OpenAI scoring

<details><summary>Actual structured payload</summary>

```json
{
  "department": "FINANCE",
  "recordType": "PaymentRecord",
  "missingFields": [
    "installmentNumber"
  ],
  "toolCallsSummary": [
    "search_plot",
    "get_plot_details",
    "get_owner",
    "search_dealer",
    "get_installment_dues",
    "get_payment_history"
  ],
  "reviewStatus": "PENDING_REVIEW",
  "needsClarification": true,
  "structuredData": {
    "plotCode": "A-118",
    "block": "D",
    "reportedPayment": {
      "amount": 200000,
      "currency": "PKR",
      "channel": "customer_reported"
    },
    "paymentConfidence": "reported_only",
    "corrections": [
      {
        "field": "block",
        "priorValue": "C",
        "correctedValue": "D",
        "evidenceQuote": "Block D"
      }
    ]
  }
}
```

</details>

### 12-duplicate-installment-notification — Duplicate installment notification

- Department: PASS (actual `FINANCE`)
- Record type: PASS (actual `PaymentRecord`)
- Extracted fields: 2/2
- Missing fields recall: 1/1
- Tool calls recall: 3/3
- Lookup ground truth: PASS
- Clarification flag: PASS
- Approval enforcement: PASS
- Notes: classified via fixture-runner; set EVAL_USE_LIVE_LLM=true for Gemini/OpenAI scoring

<details><summary>Actual structured payload</summary>

```json
{
  "department": "FINANCE",
  "recordType": "PaymentRecord",
  "missingFields": [
    "reportedPayment.amount",
    "duplicateNotificationReference"
  ],
  "toolCallsSummary": [
    "search_plot",
    "get_plot_details",
    "get_owner",
    "search_dealer",
    "get_installment_dues",
    "get_payment_history"
  ],
  "reviewStatus": "PENDING_REVIEW",
  "needsClarification": true,
  "structuredData": {
    "plotCode": "B-117",
    "paymentConfidence": "unknown",
    "installmentNumber": 2,
    "corrections": []
  }
}
```

</details>
