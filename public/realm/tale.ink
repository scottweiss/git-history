// The tale of the Watcher. Who speaks is in the tags. The realm fills in the names,
// and reads the variables to know how far one has come.

VAR land = "the realm"
VAR trunk = "main"
VAR stage = "fallen"
VAR strife = false
VAR memory = false
VAR silence = false
VAR ending = ""
VAR met = 0
VAR riddle = false

// Whether there is anything to settle in this land, and enough to remember.
VAR battles = true
VAR stones = true

// Whoever one talks to.
VAR who = "Somebody"
VAR house = ""
VAR deed = ""
VAR trade = ""

// The quarrel one has settled last.
VAR ours = ""
VAR theirs = ""
VAR file = ""

=== function shards ===
~ return strife + memory + silence

=== woke ===
You fell for a long time. Then there was paper under your hands, and it was warm. # You
You know these hills. You have looked down on them for days. # You
From up there nobody ever had a voice. # You
-> END

=== somebody ===
~ met++
{stage:
- "fallen": -> first
- "done": -> after
}
{shuffle:
- -> chat_work
- -> chat_side
- -> chat_sky
- -> chat_eye
}

= first
Don't. Don't look at me like that. Not from so close. # {who}
* [Like what?]
    Like the sky does. # {who}
* [You can see me?]
    I have felt you since I was drawn. I never thought you would have feet. # {who}
- It went quiet up there, just now. And then you dropped out of it. # {who}
You are the Watcher. Aren't you. # {who}
* [I am.]
    Then who is looking now? # {who}
    That is not a riddle. Look up. Something has opened up there, and it isn't you. # {who}
* [I only wanted to see.]
    That is what it said, too. The one before you. # {who}
    Look up. Somebody has taken your seat already. # {who}
- Go to the castle of {trunk}. The Chronicler sits in the library beside the great hall, and writes down who watches. # {who}
~ stage = "seek"
-> END

= chat_work
{deed != "":
    {deed} # {who}
    But you knew that. You were watching. # {who}
- else:
    {trade != "": I do what a {trade} does. Somebody has to, whether or not it is looked at. | I have nothing to do with any of it. } # {who}
}
-> END

= chat_side
{You have a side. I saw it when you turned. We don't have those.|I tried to walk around you, earlier. You just kept going.|May I ask what is behind you? With us there is never anything behind.} # {who}
* [You always face me.]
    Of course. Wherever you stand, that is the front. It is exhausting. # {who}
* [Say nothing.]
    Right. As before, then. # {who}
- -> END

= chat_sky
{There used to be an arrow in the sky. White, with a black rim. It pointed at my cousin for a whole minute.|Sometimes the whole land gets bigger, and we hold on to things. Was that you?|My grandmother was drawn with five strokes. Then you came closer, and she had a face. She never forgave you.} # {who}
-> END

= chat_eye
{stage == "seek": Go and see the Chronicler. And keep your hood up. It likes hoods less. | {shards() == 0: It has not blinked since you came. | {shards() == 3: You have all of the lens. Then why are you down here with me? | It opens wider with every piece you find. Have you noticed? }}} # {who}
-> END

= after
{ending:
- "stayed": You are still here. Good. It is easier to be seen by somebody one can hit with a shovel. # {who}
- "closed": I slept last night. All of us did. I had not known that one could. # {who}
- else: It nods at us now, sometimes. I think that it has better manners than you had. # {who}
}
-> END

=== soldier ===
~ met++
{stage == "fallen": -> somebody.first}
{We have been at war over a handful of lines for as long as I remember. Since this morning, I think.|They say that their version is right. We say that ours is. It is the same line.|Nobody up there ever came down to settle it. They only counted us.} # {who}
-> END

=== chronicler ===
{stage:
- "fallen": -> early
- "seek": -> early
- "done": -> written
}
-> gift ->
{shards() == 3: -> whole}
-> between

= early
Mind the ink. # Chronicler
So. The hood, the bad posture, the look of somebody who has sat for too long. You are the Watcher. # Chronicler
* [I came down.]
- They all do. You look at a thing for long enough, and then you want to be in it. # Chronicler
Every seat that somebody leaves is warm. Something sits down. You have seen the Eye. # Chronicler
* [What is it?]
    The next one. # Chronicler
* [What does it want?]
    What did you want? # Chronicler
- There was a lens on the great tower, and one could look back through it. It broke in three when the last Watcher tried. # Chronicler
One piece lies where two houses quarrel and neither gives way. That is the Shard of Strife. Go to a battle and step between them. # Chronicler
One lies among the standing stones, for whoever remembers what came first. The stones sink a little with every year. That is the Shard of Memory. # Chronicler
And one is below us. The Shard of Silence. # Chronicler
* [Below us?]
- There is a shelf in the corner behind you with a draught behind it. It opens to the name of what this whole house stands on. # Chronicler
I have written that name so often that I no longer see it. You will find it on a spine. # Chronicler
And if you meet somebody down there: don't look away. # Chronicler
~ stage = "shards"
~ riddle = true
-> gift ->
-> END

= between
{shards() == 0: Strife, memory, silence. In any order. I can wait, I am mostly ink. # Chronicler}
{shards() == 1: One. The Eye has noticed, by the way. # Chronicler}
{shards() == 2: Two. I have started a new page, in case you come back with the third. # Chronicler}
{not strife: Strife is at the crossed swords. Any of them will do. # Chronicler}
{not memory: Memory is at the standing stones. The oldest has sunk the deepest. # Chronicler}
{not silence: Silence is below, behind the shelf in the corner. What does this whole house stand on? # Chronicler}
-> END

= whole
All three. Give them here. No, don't. I would only get ink on them. # Chronicler
The door to the great tower is at the other side of the hall. It is a hundred steps, and I have never gone. # Chronicler
* [What will I see?]
    Whoever is looking. # Chronicler
* [Will you write it down?]
    I already have. I left the last line open. # Chronicler
- -> END

= written
{ending:
- "looked": "And the Watcher looked back, and somebody waved." I am quite fond of that one. # Chronicler
- "closed": "And the Watcher closed the Eye, and for one night the land was nobody's." Good work. Unsettling, but good. # Chronicler
- else: "And the Watcher stayed." I have had to order more paper. # Chronicler
}
-> END

// What nobody can find in this land the Chronicler has kept.
=== gift ===
{not battles && not strife:
    Nobody quarrels here at the moment, I am told. It makes for short chapters. Take this, somebody left it on the last battlefield. # Chronicler
    ~ strife = true
}
{not stones && not memory:
    And this land is too young for standing stones. I kept the piece that would have lain there. # Chronicler
    ~ memory = true
}
->->

=== settled ===
It is done. {ours} and {theirs} both read it, and then read it again. # You
Something glints in the trampled grass: a piece of curved glass. In it, for a moment, there is a face lit from below. # You
Of course it is only settled in here. Out there the two branches still have to meet over {file}. # You
~ strife = true
-> END

=== settled_again ===
One quarrel less. They shake hands as if it had been their idea. # You
-> END

=== remembered ===
The stones hum, one after the other, in the order in which it all happened. # You
In the middle the ground gives back a piece of glass. # You
You see a hand in it, resting on something small. It twitches, and far above you the sky moves. # You
~ memory = true
-> END

=== shelf_right ===
The book does not come out. It clicks. # You
-> END

=== shelf_wrong ===
{It is a book. It is about what you would expect.|Dust. This house does not stand on that.|Nothing happens, but somebody behind the desk sighs.} # You
-> END

=== cellar ===
They stand with their faces to you. All of them wear your hood. # You
-> END

=== hushed ===
The last piece lies on the altar, as if somebody had put it down for a moment. # You
Names are scratched into the stone around it. Everyone who came down and was not looked for. # You
There is room for one more. # You
Behind you something has stopped moving. # You
~ silence = true
-> END

=== eye ===
{shards() < 3: -> not_yet}
{stage == "done": -> again}
The three pieces find each other. The lens turns, by itself, until it points straight up. # You
And there it is. Not a god, nor a beast. It leans forward. # You
There you are. I was wondering where the little figure went. # The Eye
* [You are the Watcher now.]
    Am I? I only wanted to see. # The Eye
* [I know that voice.]
    You should. # The Eye
- You picked up a small figure in a hood and dropped it on a map. And now you move it about, and read what it is told. # The Eye
* [I am the one with the hood.]
    Yes. And which of us is pressing the keys? # The Eye
* [Then you are...]
    Go on. # The Eye
- There is a chair. There is a light on your face, and there was something else that you meant to do today. # The Eye
All these people down here knew it long before you did: whoever watches is somewhere, too. # The Eye
So. You have the lens. What do we do about me? # The Eye
* [Look back.]
    ~ ending = "looked"
    You hold the lens up and look, for as long as anybody can stand it. # You
    The one up there blinks first. Then they raise a hand, a little embarrassed. # You
* [Close the Eye.]
    ~ ending = "closed"
    You turn the lens on its side. The lids come down slowly, like an evening. # You
    For the first time nobody is looking. All over {land} people put down their tools and breathe out. # You
* [Let it watch. I am staying.]
    ~ ending = "stayed"
    Suit yourself. I will keep an eye on you. # The Eye
    Down in the yard somebody has started to sing, badly, like people do who have stopped minding. # You
- ~ stage = "done"
-> END

= not_yet
There is an iron ring here for a lens, and nothing in it. # You
{shards() > 0: What you have found fits, but it is not all there. # You}
-> END

= again
{ending:
- "closed": The sky is only a sky. # You
- "stayed": Still here? So am I. # The Eye
- else: You wave. After a moment, so do they. # You
}
-> END
