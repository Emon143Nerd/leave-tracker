import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const SEED_PASSWORD = 'Password123';

async function main() {
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);

  const people = [
    { email: 'manager@misl.test',  name: 'Rahim Uddin',    role: 'MANAGER',  department: 'Engineering' },
    { email: 'emp1@misl.test',     name: 'Karim Hossain',  role: 'EMPLOYEE', department: 'Engineering' },
    { email: 'emp2@misl.test',     name: 'Nusrat Jahan',   role: 'EMPLOYEE', department: 'Engineering' },
    { email: 'emp3@misl.test',     name: 'Tanvir Ahmed',   role: 'EMPLOYEE', department: 'Operations'  },
  ];

  for (const person of people) {
    // upsert, not create: re-running the seed must not fail
    await prisma.user.upsert({
      where:  { email: person.email },
      update: {},
      create: { ...person, passwordHash },
    });
  }

  console.log(`Seeded ${people.length} users. Password for all: ${SEED_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
