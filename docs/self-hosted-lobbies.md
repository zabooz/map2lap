# Self-hosted lobbies

The host runs Assetto Corsa’s dedicated server on their PC. Map2Lap opens an outbound connection to the relay,
and guests connect through it. This lets a host behind carrier-grade NAT run a lobby without forwarding router ports.

A lobby supports Practice or Race for up to eight drivers, within the track’s grid capacity. For a personal track,
guests can build from its code. Map2Lap checks their driving geometry against the host’s before marking them ready.
Published Map2Lap tracks use a matching installation. Kunos tracks use the selected layout and its required content.
Drivers return to the lobby when the host exits AC.

[Lobby lifecycle](../src/app/lobby.py) · [Relay client and wire protocol](../src/app/relaytunnel.py)
