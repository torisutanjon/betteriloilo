# ADR 0006: No advanced comparison and no civic assistant yet

Status: Proposed (maintainer decision pending)

## Decision
No-go for now on both.

## Advanced comparison
No-go. There is nothing sound to compare yet:

- budget years are not comparable;
- population is not published, so there is no per-person figure ([licences](../../DATA_LICENSES.md): PSA terms not verified);
- budget coverage is only the records naming "Iloilo".

Revisit when the PSA terms clear, or a complete local fiscal dataset lands.

## Civic assistant
No-go. Search and source links cover the need, and a wrong answer about public money harms people and the project.

## Conditions for a later go
| area | condition |
|---|---|
| Citations | every claim cites the record and the source snapshot |
| Abstention | it says it does not know when the data is missing |
| Coverage labelling | each answer states the coverage and period of its data |
| Prompt injection | retrieved text is treated as data; the model has no tools and no write access |
| Numbers | every number is copied from a record; the model makes none |
| Services | no proprietary AI service is required |
| Cost | a cost cap is set, and the assistant stops at it |
| Evaluation | an evaluation set passes first, including prompt injection and must-abstain cases |

Cost is not estimated here: no model, host or demand has been chosen or measured.

## Alternatives
- Assistant now, with a warning label. Rejected: a label does not stop a wrong figure being repeated.
- Comparison now, with caveats. Rejected: a chart invites the comparison the caveat forbids.

Confidence: 93%
