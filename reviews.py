"""Per-risk review records live in the same SQLite transaction as the register."""
from datetime import datetime, timezone
from engine import Risk, score


def counts(data):
    levels = [score(Risk.model_validate(r))[1] for r in data["risks"]
              if r["status"] != "Mitigated"]
    return levels.count("Critical"), levels.count("High")


def prepare(data):
    data.setdefault("revision", 0)
    data.setdefault("rejected", [])
    if "reviews" not in data:
        data["reviews"] = []
        for origin in data.get("origins", ["Legacy"] * len(data["risks"])):
            state = None
            if data.get("source") == "Groq" and origin != "Manual":
                state = {"Groq": "Pending", "Edited": "Edited"}.get(origin, "Unverified")
            data["reviews"].append(dict(state=state, evidence="", events=[]))


def log(review, action, changes=None):
    review["events"].append(dict(at=datetime.now(timezone.utc).isoformat(timespec="milliseconds"),
                                 action=action, changes=changes or {}))


def update(data, request, index, decision):
    prepare(data)
    risks, reviews = data["risks"], data["reviews"]
    origins = data.setdefault("origins", ["Legacy"] * len(risks))
    if decision:
        action = request["action"]
        if index < 0:
            raise ValueError
        if action == "Restore":
            record = data["rejected"].pop(index)
            risks.append(record["risk"])
            origins.append(record["origin"])
            reviews.append(record["review"])
            log(reviews[-1], "Restored")
        else:
            review = reviews[index]
            if not review["state"]:
                raise ValueError
            if action == "Accept" and review["state"] != "Accepted":
                review["state"] = "Accepted"
                log(review, "Accepted")
            elif action == "Reject":
                log(review, "Rejected")
                data["rejected"].append(dict(risk=risks.pop(index), origin=origins.pop(index),
                                             review=reviews.pop(index)))
            else:
                raise ValueError
    else:
        risk = Risk.model_validate(request["risk"]).model_dump()
        evidence = request.get("evidence", "" if index == -1 else reviews[index]["evidence"])
        if not isinstance(evidence, str) or len(evidence) > 800:
            raise ValueError
        evidence = evidence.strip()
        if index == -1:
            risks.append(risk)
            origins.append("Manual")
            reviews.append(dict(state=None, evidence=evidence, events=[]))
            log(reviews[-1], "Added")
        else:
            review = reviews[index]
            previous = dict(risks[index], evidence=review["evidence"])
            changes = {k: [previous.get(k), v] for k, v in dict(risk, evidence=evidence).items()
                       if v != previous.get(k)}
            if changes:
                old = previous["likelihood"] * previous["impact"]
                new = risk["likelihood"] * risk["impact"]
                if old != new:
                    changes["score"] = [old, new]
                if review["state"]:
                    review["state"] = "Edited"
                review["evidence"] = evidence
                log(review, "Edited", changes)
                if origins[index] not in ("Manual", "Legacy"):
                    origins[index] = "Edited"
                risks[index] = risk
    data["revision"] += 1


def bulk_update(data, request):
    """Validate the full selection before applying any edits in the transaction."""
    indices, changes = request["indices"], request["changes"]
    if (not isinstance(indices, list) or not indices
            or any(type(i) is not int or not 0 <= i < len(data["risks"]) for i in indices)
            or len(indices) != len(set(indices)) or not isinstance(changes, dict)
            or not changes or not changes.keys() <= {"owner", "status"}):
        raise ValueError
    validated = [Risk.model_validate({**data["risks"][i], **changes}).model_dump()
                 for i in indices]
    for i, risk in zip(indices, validated):
        update(data, {"risk": risk}, i, False)
