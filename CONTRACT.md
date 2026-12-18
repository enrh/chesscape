# Chesscape agent API contract

The server is stateless. The browser maintains the game history. Model
providers, credentials, prompts, and the user interface are outside the
scope of this contract.

## Shared model definitions

The following models define the Agent profiles, move requests, and events
returned to the browser during an Agent's turn.

```python
class AgentInfo(BaseModel):
    id: Annotated[
        str,
        Field(...,
              description='Stable identifier for the Agent')]
    intro: Annotated[
        str | None,
        Field(...,
              description='Opening line from the Agent')]
    name: Annotated[
        str,
        Field(...,
              description='Name displayed to the player')]
    elo: Annotated[
        int,
        Field(...,
              description='Target Elo for the Agent play')]
    about: Annotated[
        str,
        Field(...,
              description='General play style of the Agent')]



class AgentMoveRequest(BaseModel):
    moves: Annotated[
        list[str],
        Field(...,
              description='UCI move history from the start')]



class AgentToolAction(BaseModel):
    event: Literal['tool']
    status: Literal['started', 'complete']
    tool: Literal['legal_moves', 'stockfish']



class AgentMoveResult(BaseModel):
    event: Literal['result']
    move: Annotated[
        str,
        Field(...,
              description='UCI move selected by the Agent')]
    about: Annotated[
        str,
        Field(...,
              description=(
                  'In-character observation about the '
                  'position and the recent moves'))]



class AgentMoveError(BaseModel):
    event: Literal['error']
    category: str



AgentStreamEvent = Annotated[
    AgentToolAction | AgentMoveResult | AgentMoveError,
    Field(discriminator='event')]
```

## Agent roster information

The Agent roster and individual profiles must match the 12 profiles
bundled with the frontend. Neither endpoint should call a model provider.

```python
@router.get(
    '/agents',
    response_model=list[AgentInfo])
async def agents() -> list[AgentInfo]:
    ...



@router.get(
    '/agents/{agent_id}',
    response_model=AgentInfo)
async def agent_info(
    agent_id: str,
) -> AgentInfo:
    ...
```

## Agent move and feedback

The request path identifies the Agent. The request body contains the
complete history of moves in UCI notation, in chronological order from
the standard initial chess position.

```python
@router.post(
    '/agent/{agent_id}/move',
    response_class=StreamingResponse,
    response_model=None,
    responses={200: {'content': {'application/x-ndjson': {}}}})
async def agent_move(
    agent_id: str,
    request: AgentMoveRequest,
) -> StreamingResponse:
    ...
```

The response is an `ndjson` stream with one `AgentStreamEvent` per line.

The stream may contain zero or more tool actions. Each action must
reflect an actual tool call. Each `complete` status must correspond to an
earlier `started` status for the same call.

The stream ends with exactly one `result` or `error` event. No events may
follow. The result contains a single move and the complete observation
from the Agent.

Once the stream ends successfully, the browser must verify that the reply
is a single legal UCI move in the current position before appending it to
the history exactly once. A failed or interrupted request or an invalid
reply must leave the board and move history unchanged.
