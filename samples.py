"""Illustrative estimates. These examples never contact a model."""
from engine import Risk


def sample(title, scenario, rows):
    return dict(title=title, scenario=scenario, context="", source="Sample", tokens=None,
                risks=[Risk(title=t, category=c, likelihood=l, impact=i, owner=o,
                            reason=r, action=a).model_dump() for t,c,l,i,o,r,a in rows])


examples = [
    sample("Digital payments launch", "A 20-person fintech team in Hyderabad plans to launch a cloud payment app with a ₹50 lakh budget. It relies on a single payment gateway and a small support team.", [
        ("Customer data exposure","Security",4,5,"Security lead","The app handles payment data. Broad access could expose customer records.","Review access roles and redact payment details in logs before launch."),
        ("Payment gateway outage","Operations",5,4,"Engineering lead","A single gateway leaves no alternative route if transactions fail.","Test a fallback provider and document reconciliation steps."),
        ("Incomplete compliance review","Compliance",3,5,"Compliance lead","The launch plan does not specify a compliance sign-off.","Confirm applicable requirements with counsel and assign an owner for each check."),
        ("Unexpected cloud costs","Financial",4,3,"Finance lead","Traffic spikes could consume the limited launch budget.","Set daily spend alerts and run a peak traffic cost simulation."),
        ("Account takeover","Security",3,4,"Security lead","Weak account recovery could allow unauthorized payments.","Test recovery safeguards and require extra verification for risky changes."),
        ("Slow merchant adoption","Strategic",3,3,"Growth lead","Merchant demand has not been established in this scenario.","Pilot with a small merchant group and track active use."),
        ("Support queue backlog","Operations",4,2,"Support lead","A small team may struggle with launch requests.","Prepare templates for common issues and define escalation times."),
        ("Refund processing delays","Operations",2,3,"Operations lead","A manual refund queue could delay settlement.","Reconcile outstanding refunds daily."),
        ("Vendor fee increase","Financial",2,2,"Finance lead","A provider could change its transaction pricing.","Review pricing terms before renewal."),
        ("Inconsistent onboarding copy","Strategic",1,2,"Product lead","Multiple screens could give conflicting guidance.","Review copy across the sign-up journey.")
    ]),
    sample("Retail cloud migration","A retailer plans to move inventory and store operations to a cloud platform over one weekend.",[
        ("Inventory sync failure","Operations",4,5,"IT lead","Concurrent writes could leave stock counts inconsistent.","Reconcile item totals before reopening."),
        ("Excess access rights","Security",3,4,"IT lead","Temporary migration roles may persist.","Expire temporary access after cutover."),
        ("Overtime costs","Financial",3,2,"Finance lead","Weekend work may exceed the planned hours.","Agree staffing limits and schedule shifts."),
        ("Store training gaps","Operations",4,3,"Store manager","New tools may be unfamiliar on Monday.","Run a practice shift before cutover."),
        ("Old documentation","Strategic",2,2,"Project lead","Legacy guides could slow adoption.","Archive outdated guides.")
    ])
]
