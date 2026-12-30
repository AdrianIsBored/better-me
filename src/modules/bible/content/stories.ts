/**
 * Retellings are original wording for this app. Key verses are from the
 * World English Bible (public domain), checked against bible-api.com.
 */
export type Testament = 'new' | 'old';

export interface Story {
  /** Stable: stored with reads and notes. Never change it. */
  id: string;
  title: string;
  reference: string;
  /** bible.com passage code, e.g. "LUK.2.1-20" (first chapter for longer stories). */
  passage: string;
  testament: Testament;
  retelling: string;
  keyVerse: { text: string; reference: string };
  question: string;
}

/** Every story. The order they are read in comes from ./series. */
export const STORIES: Story[] = [
  {
    id: 'birth-of-jesus',
    title: 'The birth of Jesus',
    reference: 'Luke 2:1-20',
    passage: 'LUK.2.1-20',
    testament: 'new',
    retelling:
      'The Roman emperor Augustus ordered a census, and everyone had to register in their ancestral town. Joseph travelled from Nazareth in Galilee to Bethlehem, the city of David, because he belonged to David’s family. Mary, who was pledged to marry him and was expecting a child, went with him. While they were there, the time came for the baby to be born. She had her first son, wrapped him in strips of cloth and laid him in a feeding trough, because there was no room for them in the inn.\n\nOut in the fields nearby, shepherds were watching their flocks through the night. An angel of the Lord appeared to them, and they were terrified. The angel told them not to be afraid: this was good news of great joy for all people. A Savior, Christ the Lord, had been born that day, and they would find him lying in a feeding trough. Then a great crowd of angels filled the scene, praising God and speaking of peace on earth.\n\nThe shepherds hurried to Bethlehem and found Mary, Joseph and the baby. They told others what they had heard, and everyone was amazed. Mary treasured these things and thought about them, and the shepherds went back praising God.',
    keyVerse: { text: 'For there is born to you today, in David’s city, a Savior, who is Christ the Lord.', reference: 'Luke 2:11' },
    question: 'Who in your life could use some good news from you this week?',
  },
  {
    id: 'wise-men',
    title: 'The visit of the wise men',
    reference: 'Matthew 2:1-12',
    passage: 'MAT.2.1-12',
    testament: 'new',
    retelling:
      'After Jesus was born in Bethlehem, wise men from the east arrived in Jerusalem asking where the newborn king of the Jews was. They had seen his star and had come to worship him. King Herod was deeply troubled by the question, and the whole city with him.\n\nHerod gathered the chief priests and scribes and asked where the Christ was to be born. They answered that it would be in Bethlehem of Judea, as the prophet had written. Herod then met the wise men privately, found out when the star had appeared, and sent them to Bethlehem. He asked them to search carefully and report back, claiming that he wanted to worship the child too.\n\nAs they went, the star they had seen went ahead of them until it stood over the place where the child was. They were filled with joy. Entering the house, they saw the young child with Mary, his mother, and they knelt and worshiped him. They opened their treasures and gave him gifts of gold, frankincense and myrrh.\n\nWarned in a dream not to go back to Herod, they returned to their own country by a different road.',
    keyVerse: { text: 'When they saw the star, they rejoiced with exceedingly great joy.', reference: 'Matthew 2:10' },
    question: 'What would you be willing to travel a long way to find?',
  },
  {
    id: 'baptism',
    title: 'The baptism of Jesus',
    reference: 'Matthew 3:13-17',
    passage: 'MAT.3.13-17',
    testament: 'new',
    retelling:
      'John the Baptist had been preaching in the wilderness of Judea, calling people to turn their lives around, and many came to be baptized by him in the Jordan River. He told them that someone far greater than himself was coming after him, someone whose sandals he did not feel worthy to carry.\n\nThen Jesus came from Galilee to the Jordan to be baptized by John. John tried to stop him. He said that he was the one who needed to be baptized by Jesus, so why was Jesus coming to him? Jesus answered that they should allow it for now, because this was the fitting way to fulfill all righteousness. So John agreed.\n\nAs soon as Jesus was baptized, he came up out of the water. The heavens were opened to him, and he saw the Spirit of God coming down like a dove and resting on him. Then a voice from the heavens spoke, naming Jesus as God’s beloved Son and saying that God was very pleased with him.\n\nThis moment comes right before Jesus begins his public work. Immediately afterward, the Spirit led him into the wilderness.',
    keyVerse: { text: 'Behold, a voice out of the heavens said, “This is my beloved Son, with whom I am well pleased.”', reference: 'Matthew 3:17' },
    question: 'Where might humility be the right move for you today?',
  },
  {
    id: 'temptation',
    title: 'Tested in the wilderness',
    reference: 'Matthew 4:1-11',
    passage: 'MAT.4.1-11',
    testament: 'new',
    retelling:
      'After his baptism, Jesus was led by the Spirit into the wilderness to be tempted by the devil. He fasted forty days and forty nights, and afterward he was hungry.\n\nThe tempter came and said that if he was the Son of God, he should command the stones to turn into bread. Jesus answered from the scriptures: people do not live on bread alone, but on every word that comes from God.\n\nNext the devil took him to the holy city, set him on the highest point of the temple, and told him to throw himself down. He even quoted scripture, saying that angels would catch him. Jesus replied that it is also written that you must not test the Lord your God.\n\nFinally the devil took him to a very high mountain and showed him all the kingdoms of the world and their glory. All of this, he said, he would give to Jesus if Jesus would fall down and worship him. Jesus told Satan to go away, because it is written that you must worship the Lord your God and serve only him.\n\nThen the devil left him, and angels came and took care of him.',
    keyVerse: { text: 'But he answered, “It is written, ‘Man shall not live by bread alone, but by every word that proceeds out of the mouth of God.’”', reference: 'Matthew 4:4' },
    question: 'When are you most easily tempted, and what helps you stand firm?',
  },
  {
    id: 'fishermen',
    title: 'The great catch of fish',
    reference: 'Luke 5:1-11',
    passage: 'LUK.5.1-11',
    testament: 'new',
    retelling:
      'Jesus was standing by the lake of Gennesaret while a crowd pressed close to hear God’s word. He saw two boats at the shore; the fishermen had stepped out and were washing their nets. He got into Simon’s boat, asked him to push out a little from land, and taught the people from there.\n\nWhen he finished speaking, he told Simon to go out into deep water and let down the nets. Simon answered that they had worked all night and caught nothing, but because Jesus said so, he would do it. When they did, they caught so many fish that the nets began to break. They signaled to their partners in the other boat, and both boats became so full that they started to sink.\n\nSeeing this, Simon Peter fell down at Jesus’ knees and asked him to leave, saying he was a sinful man. He and everyone with him were amazed, including James and John, the sons of Zebedee. Jesus told Simon not to be afraid: from now on he would be catching people.\n\nWhen they had brought their boats to land, they left everything and followed him.',
    keyVerse: { text: 'Don’t be afraid. From now on you will be catching people alive.', reference: 'Luke 5:10b' },
    question: 'Is there something worth trying once more, even after a long night of nothing?',
  },
  {
    id: 'water-into-wine',
    title: 'Water into wine',
    reference: 'John 2:1-11',
    passage: 'JHN.2.1-11',
    testament: 'new',
    retelling:
      'There was a wedding in Cana of Galilee. The mother of Jesus was there, and Jesus and his disciples had been invited too. Partway through the celebration the wine ran out, and his mother told him about it. Jesus replied that his hour had not yet come. Still, his mother told the servants to do whatever he said.\n\nSix stone water jars stood nearby, used for Jewish ceremonial washing, each holding a large amount. Jesus told the servants to fill them with water, and they filled them to the brim. Then he told them to draw some out and take it to the man in charge of the feast.\n\nThe steward tasted the water, which had now become wine. He did not know where it had come from, though the servants did. He called the bridegroom and remarked that people usually serve the good wine first and bring out the cheaper wine once the guests have drunk freely, but the bridegroom had saved the good wine until now.\n\nJohn calls this the first of Jesus’ signs. It revealed his glory, and his disciples believed in him.',
    keyVerse: { text: 'His mother said to the servants, “Whatever he says to you, do it.”', reference: 'John 2:5' },
    question: 'What small, ordinary task could you do well today, even if no one notices?',
  },
  {
    id: 'woman-at-well',
    title: 'The woman at the well',
    reference: 'John 4:1-42',
    passage: 'JHN.4.1-42',
    testament: 'new',
    retelling:
      'Travelling from Judea to Galilee, Jesus passed through Samaria. Tired from the journey, he sat down by Jacob’s well at about noon. A Samaritan woman came to draw water, and Jesus asked her for a drink. She was surprised, since Jews and Samaritans did not usually have dealings with each other.\n\nJesus said that if she knew who was asking, she would have asked him, and he would have given her living water. Whoever drank it would never thirst again. She asked for this water. Jesus then spoke about her life, including that she had had five husbands and that the man she was with now was not her husband. She recognized him as a prophet and raised the old question of where people should worship. Jesus said the time had come when true worshipers would worship in spirit and truth, wherever they were.\n\nShe mentioned the coming Messiah, and Jesus told her that he was the one. Leaving her water jar, she went into town and invited people to come and see. Many Samaritans believed, and they asked Jesus to stay. He remained two days, and many more believed.',
    keyVerse: { text: 'but whoever drinks of the water that I will give him will never thirst again; but the water that I will give him will become in him a well of water springing up to eternal life.', reference: 'John 4:14' },
    question: 'What are you thirsty for that everyday things have not satisfied?',
  },
  {
    id: 'through-the-roof',
    title: 'Lowered through the roof',
    reference: 'Mark 2:1-12',
    passage: 'MRK.2.1-12',
    testament: 'new',
    retelling:
      'Some days after Jesus returned to Capernaum, word spread that he was at home. So many people gathered that there was no room left, not even around the door, and he was speaking the word to them.\n\nFour people arrived carrying a paralyzed man. They could not get near Jesus because of the crowd, so they went up, removed part of the roof above him, and lowered the mat with the man lying on it. When Jesus saw their faith, he told the man that his sins were forgiven.\n\nSome scribes sitting there thought to themselves that this was blasphemy, since only God can forgive sins. Jesus knew what they were thinking and asked which was easier to say: that the man’s sins were forgiven, or that he should get up, take his mat and walk. So that they would know the Son of Man had authority on earth to forgive sins, he turned to the paralyzed man and told him to get up, pick up his mat and go home.\n\nThe man stood at once, took the mat and walked out in front of them all. Everyone was amazed and glorified God, saying they had never seen anything like it.',
    keyVerse: { text: 'Jesus, seeing their faith, said to the paralytic, “Son, your sins are forgiven you.”', reference: 'Mark 2:5' },
    question: 'Who would carry you when you cannot walk on your own, and whom could you carry?',
  },
  {
    id: 'sermon-on-the-mount',
    title: 'The Sermon on the Mount',
    reference: 'Matthew 5–7',
    passage: 'MAT.5',
    testament: 'new',
    retelling:
      'Seeing the crowds, Jesus went up on a mountain, sat down and taught his disciples. He began with blessings for people the world often overlooks: the poor in spirit, those who mourn, the gentle, those who hunger for what is right, the merciful, the pure in heart, the peacemakers and the persecuted.\n\nHe told his listeners that they were the salt of the earth and the light of the world. He taught that the heart matters as much as outward actions: deal with anger, be faithful, keep your word, do not repay evil with evil, and love even your enemies. Give, pray and fast quietly, not to be noticed. He taught them the prayer that begins “Our Father.”\n\nHe urged them to store up treasure in heaven rather than on earth, and not to be anxious about food or clothing, since God feeds the birds and clothes the flowers. Seek God’s kingdom first. Do not judge harshly; ask, seek and knock.\n\nHe ended with two builders. The one who hears these words and acts on them is like a wise man whose house stood firm on rock. The other built on sand, and his house fell.',
    keyVerse: { text: 'Therefore whatever you desire for men to do to you, you shall also do to them; for this is the law and the prophets.', reference: 'Matthew 7:12' },
    question: 'Which part of this teaching would change your week the most if you practiced it?',
  },
  {
    id: 'calming-the-storm',
    title: 'Calming the storm',
    reference: 'Mark 4:35-41',
    passage: 'MRK.4.35-41',
    testament: 'new',
    retelling:
      'Jesus had spent the day teaching beside the lake, speaking to a large crowd from a boat. When evening came, he said to his disciples, “Let’s go over to the other side.” Leaving the crowd, they took him along in the boat, just as he was, and other small boats went with them.\n\nA violent windstorm came up. The waves beat into the boat so hard that it was already filling with water. Jesus, meanwhile, was in the stern, asleep on a cushion.\n\nThe disciples woke him and asked, in effect, whether he did not care that they were about to die. Jesus got up, rebuked the wind, and spoke to the sea, telling it to be quiet and still. The wind stopped, and there was a great calm.\n\nThen he turned to them and asked why they were so afraid, and how it was that they had no faith.\n\nThe disciples were greatly awed. They kept saying to one another, wondering who this could be, that even the wind and the sea obeyed him. The crossing that began as an ordinary evening trip left them with a much bigger question about the person in their boat.',
    keyVerse: { text: 'He awoke, and rebuked the wind, and said to the sea, “Peace! Be still!” The wind ceased, and there was a great calm.', reference: 'Mark 4:39' },
    question: 'What storm are you in right now, and what would calm look like?',
  },
  {
    id: 'five-thousand',
    title: 'Feeding the five thousand',
    reference: 'John 6:1-14',
    passage: 'JHN.6.1-14',
    testament: 'new',
    retelling:
      'Jesus crossed to the other side of the Sea of Galilee, and a large crowd followed him because they had seen the signs he did for the sick. He went up on a mountain and sat with his disciples. The Passover was near.\n\nLooking up and seeing the crowd coming, Jesus asked Philip where they could buy bread for all these people. He said this to test him, for he already knew what he would do. Philip answered that even two hundred denarii worth of bread would not be enough for each to get a little. Andrew, Simon Peter’s brother, mentioned a boy who had five barley loaves and two fish, but wondered what good they were among so many.\n\nJesus had the people sit down on the grass; there were about five thousand men. He took the loaves, gave thanks, and distributed them, and did the same with the fish. Everyone had as much as they wanted.\n\nWhen they were full, he asked the disciples to gather the leftovers so nothing would be wasted. They filled twelve baskets with pieces from the five loaves. Seeing this sign, people said that this was truly the prophet who was to come.',
    keyVerse: { text: 'Jesus took the loaves; and having given thanks, he distributed to the disciples, and the disciples to those who were sitting down; likewise also of the fish as much as they desired.', reference: 'John 6:11' },
    question: 'What little thing do you have that could be shared anyway?',
  },
  {
    id: 'walking-on-water',
    title: 'Walking on the water',
    reference: 'Matthew 14:22-33',
    passage: 'MAT.14.22-33',
    testament: 'new',
    retelling:
      'After feeding a great crowd, Jesus had his disciples get into a boat and go ahead of him to the other side while he sent the people away. Then he went up the mountain alone to pray, and he was still there when evening came.\n\nThe boat was now in the middle of the sea, battered by waves because the wind was against it. In the last part of the night, Jesus came to them, walking on the water. When the disciples saw him, they were terrified and cried out, thinking it was a ghost. Jesus spoke to them at once, telling them to take courage and not be afraid.\n\nPeter answered that if it was really Jesus, he should tell him to come to him on the water. Jesus said, “Come!” Peter climbed out of the boat and walked on the water toward him. But when he saw how strong the wind was, he became afraid and began to sink, and he cried out for the Lord to save him.\n\nImmediately Jesus stretched out his hand, caught him, and asked why he had doubted. When they got into the boat, the wind stopped, and those in the boat worshiped him.',
    keyVerse: { text: 'But immediately Jesus spoke to them, saying, “Cheer up! It is I! Don’t be afraid.”', reference: 'Matthew 14:27' },
    question: 'What step would you take if you kept your eyes off the wind?',
  },
  {
    id: 'good-samaritan',
    title: 'The good Samaritan',
    reference: 'Luke 10:25-37',
    passage: 'LUK.10.25-37',
    testament: 'new',
    retelling:
      'An expert in the law stood up to test Jesus, asking what he must do to inherit eternal life. Jesus asked what the law said. The man answered: love God with your whole being, and love your neighbor as yourself. Jesus agreed. Wanting to justify himself, the man then asked, “Who is my neighbor?”\n\nJesus answered with a story. A man going down from Jerusalem to Jericho was attacked by robbers, who stripped him, beat him and left him half dead. A priest came by, saw him and passed on the other side. A Levite did the same.\n\nThen a Samaritan, from a people the listener would have looked down on, came to where the man was. Moved with compassion, he bandaged his wounds, pouring on oil and wine. He set him on his own animal, took him to an inn and cared for him. The next day he paid the innkeeper two denarii and promised to cover any extra cost when he returned.\n\nJesus asked which of the three had been a neighbor to the wounded man. The expert said it was the one who showed mercy. Jesus told him to go and do the same.',
    keyVerse: { text: 'He answered, “You shall love the Lord your God with all your heart, with all your soul, with all your strength, and with all your mind; and your neighbor as yourself.”', reference: 'Luke 10:27' },
    question: 'Who is it easy for you to walk past, and what would stopping look like?',
  },
  {
    id: 'prodigal-son',
    title: 'The prodigal son',
    reference: 'Luke 15:11-32',
    passage: 'LUK.15.11-32',
    testament: 'new',
    retelling:
      'Jesus told of a man with two sons. The younger asked for his share of the inheritance, and the father divided his property between them. Not long after, the younger son left for a far country and wasted everything on reckless living.\n\nThen a severe famine came. Desperate, he took a job feeding pigs and longed to eat their food. Coming to his senses, he remembered that even his father’s hired servants had more than enough bread. He decided to go home, admit he had sinned, and ask to be treated as a servant.\n\nWhile he was still far off, his father saw him, was moved with compassion, ran to him, embraced him and kissed him. The son began his speech, but the father called for the best robe, a ring and sandals, and a feast. His son had been lost and was found.\n\nThe older son, coming in from the field, heard music and was angry. He would not go in. When his father came out to plead with him, he complained that he had served faithfully for years without such a party. The father answered that everything he had was his, but it was right to celebrate, because his brother was alive again.',
    keyVerse: { text: 'He arose, and came to his father. But while he was still far off, his father saw him, and was moved with compassion, and ran, and fell on his neck, and kissed him.', reference: 'Luke 15:20' },
    question: 'Which of the three people do you see yourself in today?',
  },
  {
    id: 'lazarus',
    title: 'The raising of Lazarus',
    reference: 'John 11:1-44',
    passage: 'JHN.11.1-44',
    testament: 'new',
    retelling:
      'Lazarus of Bethany, the brother of Mary and Martha, fell ill, and the sisters sent word to Jesus. Jesus loved the three of them, yet he stayed where he was two more days before setting out for Judea, even though his disciples warned that people there had recently tried to stone him.\n\nBy the time he arrived, Lazarus had been in the tomb four days. Martha went out to meet him and said that if he had been there, her brother would not have died. Jesus told her that her brother would rise again, and that he himself is the resurrection and the life. She said she believed he was the Christ, the Son of God.\n\nMary came too, weeping, with those who were mourning with her. Jesus was deeply moved, and he wept. At the tomb, a cave with a stone against it, he asked for the stone to be taken away. Martha objected that there would be a smell by now. Jesus reminded her to believe.\n\nHe prayed aloud to his Father, then called, “Lazarus, come out!” The dead man came out, still wrapped in burial cloths, and Jesus told them to unbind him and let him go.',
    keyVerse: { text: 'I am the resurrection and the life. He who believes in me will still live, even if he dies.', reference: 'John 11:25b' },
    question: 'Who is grieving near you, and how could you simply be with them?',
  },
  {
    id: 'zacchaeus',
    title: 'Zacchaeus in the tree',
    reference: 'Luke 19:1-10',
    passage: 'LUK.19.1-10',
    testament: 'new',
    retelling:
      'Jesus was passing through Jericho. A man there named Zacchaeus was a chief tax collector, and he was rich. He wanted to see who Jesus was, but he was short and could not see over the crowd. So he ran on ahead and climbed a sycamore tree along the route.\n\nWhen Jesus reached the spot, he looked up, called Zacchaeus by name and told him to hurry down, because he meant to stay at his house that day. Zacchaeus came down quickly and welcomed him with joy.\n\nThe people who saw it grumbled that Jesus had gone to be the guest of a man who was a sinner.\n\nZacchaeus stood and told the Lord that he would give half of his goods to the poor, and that if he had cheated anyone, he would pay back four times as much.\n\nJesus said that salvation had come to this house that day, because this man too was a son of Abraham. The Son of Man, he explained, came to look for and to save what was lost.\n\nA single visit turned a man who was known for taking into a man eager to give back.',
    keyVerse: { text: 'For the Son of Man came to seek and to save that which was lost.', reference: 'Luke 19:10' },
    question: 'Is there something you want to make right?',
  },
  {
    id: 'washing-feet',
    title: 'Washing the disciples’ feet',
    reference: 'John 13:1-17',
    passage: 'JHN.13.1-17',
    testament: 'new',
    retelling:
      'Before the Passover feast, Jesus knew that his time had come to leave this world and return to the Father. Having loved his own, he loved them to the end.\n\nDuring supper, he got up, laid aside his outer garments and wrapped a towel around his waist. He poured water into a basin and began to wash the disciples’ feet, drying them with the towel. This was a servant’s job, not a teacher’s.\n\nWhen he came to Simon Peter, Peter asked whether the Lord was really going to wash his feet. Jesus said that Peter did not understand now but would later. Peter insisted that Jesus would never wash them. Jesus answered that if he did not wash him, Peter would have no part with him. At that, Peter asked him to wash his hands and head as well.\n\nAfter washing their feet, Jesus dressed, sat down again and asked if they understood what he had done. They called him Teacher and Lord, and rightly so. If their Lord and Teacher had washed their feet, they ought to wash one another’s feet. He had given them an example, and they would be blessed if they did it.',
    keyVerse: { text: 'If I then, the Lord and the Teacher, have washed your feet, you also ought to wash one another’s feet.', reference: 'John 13:14' },
    question: 'What humble act of service could you offer someone today?',
  },
  {
    id: 'gethsemane',
    title: 'Prayer and arrest in Gethsemane',
    reference: 'Matthew 26:36-56',
    passage: 'MAT.26.36-56',
    testament: 'new',
    retelling:
      'After the last supper, Jesus went with his disciples to a place called Gethsemane. Taking Peter and the two sons of Zebedee a little further, he became deeply sorrowful and troubled, and asked them to stay and keep watch with him.\n\nGoing a bit further, he fell on his face and prayed that, if possible, this cup might pass from him; yet he wanted his Father’s will rather than his own. Returning, he found the disciples asleep and asked Peter whether they could not watch with him for one hour. The spirit is willing, he said, but the flesh is weak. He went away to pray again, and then a third time, and each time he came back to find them sleeping.\n\nThen Judas arrived with a large crowd carrying swords and clubs, sent by the chief priests and elders. He had arranged a signal: a kiss. They seized Jesus. One of his companions drew a sword and struck the high priest’s servant, cutting off his ear. Jesus told him to put the sword away, because those who take up the sword die by it.\n\nThen all the disciples left him and fled.',
    keyVerse: { text: 'He went forward a little, fell on his face, and prayed, saying, “My Father, if it is possible, let this cup pass away from me; nevertheless, not what I desire, but what you desire.”', reference: 'Matthew 26:39' },
    question: 'What hard thing do you need to be honest about in prayer or reflection?',
  },
  {
    id: 'crucifixion',
    title: 'The crucifixion',
    reference: 'Luke 23:26-49',
    passage: 'LUK.23.26-49',
    testament: 'new',
    retelling:
      'As Jesus was led away, soldiers seized Simon of Cyrene, who was coming in from the country, and made him carry the cross behind Jesus. A large crowd followed, including women who wept for him. Jesus told them to weep instead for themselves and their children, because hard days were coming.\n\nTwo criminals were led out to be put to death with him. At the place called The Skull, they crucified him, with one criminal on his right and one on his left. Jesus asked the Father to forgive those doing it. The soldiers divided his clothes by casting lots. Rulers scoffed, soldiers mocked, and a sign above him read that this was the King of the Jews.\n\nOne of the criminals insulted him. The other rebuked him, saying that they were getting what they deserved, but this man had done nothing wrong. He asked Jesus to remember him, and Jesus promised that he would be with him in Paradise that day.\n\nAt about noon, darkness covered the land until three, and the curtain of the temple was torn. Jesus cried out, committing his spirit into his Father’s hands, and died. A centurion declared that he was a righteous man.',
    keyVerse: { text: 'Father, forgive them, for they don’t know what they are doing.', reference: 'Luke 23:34a' },
    question: 'Is there someone you are finding hard to forgive?',
  },
  {
    id: 'resurrection',
    title: 'The empty tomb',
    reference: 'Matthew 28:1-10; John 20:1-18',
    passage: 'MAT.28.1-10',
    testament: 'new',
    retelling:
      'After the Sabbath, as the first day of the week was dawning, Mary Magdalene and the other Mary went to see the tomb. There was a great earthquake, for an angel of the Lord came down, rolled back the stone and sat on it. The guards shook with fear and became like dead men.\n\nThe angel told the women not to be afraid. He knew they were looking for Jesus, who had been crucified. Jesus was not there; he had risen, just as he said. The angel invited them to see where he had lain, then told them to go quickly and tell the disciples that he was going ahead of them into Galilee.\n\nThe women left the tomb with fear and great joy, running to bring the news. On the way, Jesus met them. They took hold of his feet and worshiped him, and he repeated that they should tell his brothers to go to Galilee.\n\nJohn’s Gospel adds that Mary Magdalene stood weeping outside the tomb and saw Jesus without recognizing him, supposing he was the gardener. When he said her name, she knew him, and went to tell the disciples that she had seen the Lord.',
    keyVerse: { text: 'He is not here, for he has risen, just like he said. Come, see the place where the Lord was lying.', reference: 'Matthew 28:6' },
    question: 'Where do you need hope after something that felt like an ending?',
  },
  {
    id: 'pentecost',
    title: 'Pentecost',
    reference: 'Acts 2:1-41',
    passage: 'ACT.2.1-41',
    testament: 'new',
    retelling:
      'On the day of Pentecost the believers were all together in one place. Suddenly a sound like a rushing, mighty wind came from the sky and filled the house. Tongues like fire appeared, resting on each of them. They were all filled with the Holy Spirit and began to speak in other languages, as the Spirit enabled them.\n\nDevout Jews from many nations were staying in Jerusalem. When they heard the noise, a crowd gathered, and each was bewildered to hear them speaking in his own language about the mighty works of God. Some asked what this could mean. Others mocked, saying they had been drinking.\n\nPeter stood up with the eleven and explained that they were not drunk, since it was only nine in the morning. This was what the prophet Joel had described: God pouring out his Spirit. He spoke about Jesus, who had been crucified, and declared that God had raised him up and made him both Lord and Christ.\n\nCut to the heart, the listeners asked what they should do. Peter told them to repent and be baptized. About three thousand people were added that day.',
    keyVerse: { text: 'They were all filled with the Holy Spirit, and began to speak with other languages, as the Spirit gave them the ability to speak.', reference: 'Acts 2:4' },
    question: 'How could you speak so that the person in front of you truly understands?',
  },
  {
    id: 'road-to-damascus',
    title: 'Saul on the road to Damascus',
    reference: 'Acts 9:1-19',
    passage: 'ACT.9.1-19',
    testament: 'new',
    retelling:
      'Saul was still breathing threats against the disciples of the Lord. He asked the high priest for letters to the synagogues in Damascus, so that he could arrest any followers of the Way he found there and bring them bound to Jerusalem.\n\nAs he neared Damascus, a light from the sky suddenly shone around him. He fell to the ground and heard a voice asking why he was persecuting him. When Saul asked who was speaking, the answer was that it was Jesus, the one he was persecuting. He was told to get up and go into the city, where he would learn what to do. His companions heard the sound but saw no one. Saul got up unable to see, and they led him by the hand. For three days he was without sight and did not eat or drink.\n\nIn Damascus, the Lord told a disciple named Ananias to go to him. Ananias hesitated, knowing Saul’s reputation, but the Lord said Saul was a chosen vessel. Ananias went, laid his hands on him and called him brother. Something like scales fell from Saul’s eyes. He could see again, was baptized and ate.',
    keyVerse: { text: 'He fell on the earth, and heard a voice saying to him, “Saul, Saul, why do you persecute me?”', reference: 'Acts 9:4' },
    question: 'Who have you written off that might still change?',
  },
  {
    id: 'creation',
    title: 'Creation',
    reference: 'Genesis 1:1 – 2:3',
    passage: 'GEN.1',
    testament: 'old',
    retelling:
      'In the beginning God created the heavens and the earth. The earth was formless and empty, and darkness lay over the deep. God said, “Let there be light,” and there was light. He separated it from the darkness, calling one Day and the other Night.\n\nOn the second day God made an expanse to separate the waters, and called it sky. On the third he gathered the waters so that dry land appeared, and the land brought forth plants and fruit trees. On the fourth he set lights in the sky, the sun, moon and stars, to mark days, seasons and years. On the fifth the waters filled with living creatures and birds flew above the earth, and God blessed them.\n\nOn the sixth day God made the animals of the land. Then he made human beings in his own image, male and female. He blessed them, told them to be fruitful and fill the earth, and gave them care over the other creatures.\n\nGod looked at everything he had made, and it was very good. On the seventh day he rested from his work, and he blessed that day and made it holy.',
    keyVerse: { text: 'God saw everything that he had made, and, behold, it was very good. There was evening and there was morning, a sixth day.', reference: 'Genesis 1:31' },
    question: 'What is one good thing around you that you could stop and notice today?',
  },
  {
    id: 'noah',
    title: 'Noah and the ark',
    reference: 'Genesis 6–9',
    passage: 'GEN.6',
    testament: 'old',
    retelling:
      'God saw that human wickedness had become great and the earth was filled with violence, and he was grieved. But Noah found favor in his eyes. God told him that he would bring a flood, and instructed him to build an ark of gopher wood with rooms inside, sealed with pitch.\n\nNoah did everything God commanded. He went into the ark with his wife, his three sons and their wives, along with animals and birds of every kind and food for them all. Rain fell for forty days and forty nights, and the waters covered even the high mountains.\n\nGod remembered Noah and sent a wind, and the waters began to go down. The ark came to rest on the mountains of Ararat. Noah sent out a raven, and then a dove. The dove eventually returned with a fresh olive leaf, and later did not come back at all.\n\nWhen the ground was dry, they left the ark, and Noah built an altar. God blessed Noah and his sons and made a covenant never again to destroy the earth with a flood. He set the rainbow in the clouds as the sign of that promise.',
    keyVerse: { text: 'I set my rainbow in the cloud, and it will be a sign of a covenant between me and the earth.', reference: 'Genesis 9:13' },
    question: 'What are you building patiently, before others can see why?',
  },
  {
    id: 'call-of-abram',
    title: 'The call of Abram',
    reference: 'Genesis 12:1-9',
    passage: 'GEN.12.1-9',
    testament: 'old',
    retelling:
      'The Lord told Abram to leave his country, his relatives and his father’s house, and go to a land that God would show him. Along with the command came large promises. God would make him into a great nation, bless him and make his name great. Abram would be a blessing, and through him all the families of the earth would be blessed.\n\nSo Abram went, as the Lord had said. He was seventy-five years old when he left Haran. He took his wife Sarai, his nephew Lot, the possessions they had gathered and the people who had joined their household, and they set out for the land of Canaan.\n\nThey arrived and passed through to Shechem, to the oak of Moreh. The Canaanites were living in the land at that time. The Lord appeared to Abram and said he would give this land to his offspring, and Abram built an altar there. He moved on to the hill country east of Bethel, pitched his tent, built another altar and called on the name of the Lord. Then he continued, traveling toward the south.\n\nHe set out trusting a promise whose fulfillment he could not yet see.',
    keyVerse: { text: 'I will make of you a great nation. I will bless you and make your name great. You will be a blessing.', reference: 'Genesis 12:2' },
    question: 'What might you need to leave behind in order to move forward?',
  },
  {
    id: 'joseph',
    title: 'Joseph and his brothers',
    reference: 'Genesis 37; 39–45; 50',
    passage: 'GEN.37',
    testament: 'old',
    retelling:
      'Jacob loved his son Joseph more than his other sons and gave him a special coat. Joseph’s brothers hated him, all the more when he told them dreams in which they bowed to him. One day they threw him into a pit and sold him to traders, then led their father to believe a wild animal had killed him.\n\nIn Egypt, Joseph served an officer named Potiphar. Falsely accused by Potiphar’s wife, he was put in prison, yet the Lord was with him. There he explained the dreams of two of Pharaoh’s officials. Later, when Pharaoh had troubling dreams, Joseph was brought out. He explained that seven years of plenty would be followed by seven years of famine, and Pharaoh put him in charge of preparing.\n\nWhen famine came, Joseph’s brothers traveled to Egypt to buy grain and did not recognize him. After testing them, he wept and told them who he was. He urged them not to be angry with themselves, because God had sent him ahead to preserve life. He brought his father and family to Egypt. After Jacob died, Joseph reassured his fearful brothers that he would care for them.',
    keyVerse: { text: 'As for you, you meant evil against me, but God meant it for good, to bring to pass, as it is today, to save many people alive.', reference: 'Genesis 50:20' },
    question: 'Has something painful in your past led to anything good?',
  },
  {
    id: 'red-sea',
    title: 'Crossing the sea',
    reference: 'Exodus 14',
    passage: 'EXO.14',
    testament: 'old',
    retelling:
      'After many plagues, Pharaoh had let the Israelites leave Egypt. God led them by a pillar of cloud during the day and a pillar of fire at night. Then Pharaoh changed his mind and set out after them with his chariots and army.\n\nThe Israelites were camped by the sea. When they saw the Egyptians coming, they were terrified and complained to Moses that it would have been better to stay in Egypt than to die in the wilderness. Moses told them not to be afraid, but to stand still and see how the Lord would rescue them that day.\n\nThe pillar of cloud moved between the two camps. Moses stretched out his hand over the sea, and the Lord drove the water back with a strong east wind all night. The Israelites walked through on dry ground, with walls of water on either side.\n\nThe Egyptians followed them in, but their chariot wheels became stuck. Moses stretched out his hand again, and the waters returned and covered the army. When Israel saw what the Lord had done, the people feared the Lord and trusted him and his servant Moses.',
    keyVerse: { text: 'Yahweh will fight for you, and you shall be still.', reference: 'Exodus 14:14' },
    question: 'Where could you pause and be still before reacting?',
  },
  {
    id: 'david-goliath',
    title: 'David and Goliath',
    reference: '1 Samuel 17',
    passage: '1SA.17',
    testament: 'old',
    retelling:
      'The Israelite and Philistine armies faced each other across a valley. A giant Philistine champion named Goliath, heavily armored, came out morning and evening for forty days, challenging Israel to send one man to fight him. King Saul and his men were dismayed.\n\nDavid, the youngest son of Jesse, looked after sheep. His father sent him to take food to his older brothers at the front. When David heard the challenge, he said he would fight. Saul doubted him because he was only a youth, but David answered that he had rescued his sheep from lions and bears, and the Lord who delivered him then would deliver him now.\n\nSaul dressed him in armor, but David was not used to it and took it off. He took his staff, chose five smooth stones from the brook and went out with his sling. Goliath mocked him. David replied that Goliath came with sword and spear, but he came in the name of the Lord.\n\nDavid ran toward him, slung a stone and struck him on the forehead, and Goliath fell face down. Seeing their champion dead, the Philistines fled.',
    keyVerse: { text: 'Then David said to the Philistine, “You come to me with a sword, with a spear, and with a javelin; but I come to you in the name of Yahweh of Armies, the God of the armies of Israel, whom you have defied.”', reference: '1 Samuel 17:45' },
    question: 'What giant are you facing, and what experience can you draw on?',
  },
  {
    id: 'daniel-lions',
    title: 'Daniel in the lions’ den',
    reference: 'Daniel 6',
    passage: 'DAN.6',
    testament: 'old',
    retelling:
      'King Darius appointed officials over his kingdom, and Daniel was one of three presidents above them. Daniel served so well that the king planned to put him over the whole realm. Jealous, the others looked for some fault in him and found none, so they decided to target his devotion to God.\n\nThey persuaded the king to sign a decree: for thirty days, anyone who prayed to any god or man other than the king would be thrown into a den of lions. When Daniel learned it had been signed, he went home, where his windows opened toward Jerusalem, knelt three times a day and prayed and gave thanks, just as he had before.\n\nThe men reported him. The king was very displeased with himself and tried until sunset to save Daniel, but the decree could not be changed. Daniel was thrown into the den, and the king expressed hope that his God would deliver him. Darius spent the night fasting and could not sleep.\n\nAt dawn he hurried to the den and called out. Daniel answered that God had sent his angel and shut the lions’ mouths. He was lifted out unharmed.',
    keyVerse: { text: 'My God has sent his angel, and has shut the lions’ mouths, and they have not hurt me; because as before him innocence was found in me; and also before you, O king, I have done no harm.', reference: 'Daniel 6:22' },
    question: 'Which good habit do you want to keep even when it is inconvenient?',
  },
  {
    id: 'jonah',
    title: 'Jonah and the great fish',
    reference: 'Jonah 1–4',
    passage: 'JON.1',
    testament: 'old',
    retelling:
      'The Lord told Jonah to go to the great city of Nineveh and preach against its wickedness. Instead, Jonah boarded a ship headed for Tarshish, in the opposite direction. A violent storm arose. Jonah admitted he was running from the Lord and told the sailors to throw him overboard. Reluctantly they did, and the sea became calm.\n\nThe Lord prepared a huge fish to swallow Jonah, and he was inside it three days and three nights. There he prayed, and the fish released him onto dry land.\n\nGod sent him to Nineveh a second time, and this time he went. He announced that in forty days the city would be overthrown. The people believed God, fasted and put on sackcloth, from the greatest to the least, including the king. When God saw that they turned from their evil ways, he did not bring the disaster.\n\nJonah was very angry. He had known that God was gracious and merciful. God gave a vine to shade him and then let it wither, and when Jonah grieved over the plant, God asked whether he should not care about a city full of people.',
    keyVerse: { text: 'He said, “I called because of my affliction to Yahweh. He answered me. Out of the belly of Sheol I cried. You heard my voice.”', reference: 'Jonah 2:2' },
    question: 'Is there a task you have been avoiding?',
  },
];
