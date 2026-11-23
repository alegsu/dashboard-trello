import { prisma } from './prisma.js';

/**
 * Archivia automaticamente le schede presenti nelle liste 'Fatto' o 'Completato'
 * che risultano completate o ferme da più di `days` giorni.
 */
export async function runAutoArchive(customDays = null) {
  try {
    let days = customDays;
    if (days === null || days === undefined || isNaN(days)) {
      const setting = await prisma.systemSetting.findUnique({
        where: { key: 'AUTO_ARCHIVE_DAYS' }
      });
      days = setting?.value ? parseInt(setting.value, 10) : 7;
    }
    if (isNaN(days) || days < 1) days = 7;

    const limitDate = new Date();
    limitDate.setDate(limitDate.getDate() - days);

    // Trova tutte le liste "Fatto" o "Completato"
    const doneLists = await prisma.list.findMany({
      where: {
        OR: [
          { name: { contains: 'fatto', mode: 'insensitive' } },
          { name: { contains: 'completat', mode: 'insensitive' } }
        ]
      },
      select: { id: true, name: true }
    });

    const doneListIds = doneLists.map(l => l.id);
    if (doneListIds.length === 0) {
      return { success: true, count: 0, days };
    }

    // Archivia tutte le schede in quelle liste che sono ferme/completate da più di `days` giorni
    const result = await prisma.card.updateMany({
      where: {
        listId: { in: doneListIds },
        isArchived: false,
        OR: [
          { completedAt: { lt: limitDate } },
          { AND: [{ completedAt: null }, { updatedAt: { lt: limitDate } }] }
        ]
      },
      data: {
        isArchived: true
      }
    });

    // Registra timestamp dell'ultima esecuzione
    await prisma.systemSetting.upsert({
      where: { key: 'LAST_AUTO_ARCHIVE_RUN' },
      update: { value: new Date().toISOString() },
      create: { key: 'LAST_AUTO_ARCHIVE_RUN', value: new Date().toISOString() }
    });

    console.log(`[AutoArchive] Archiviate con successo ${result.count} schede in 'FATTO' da più di ${days} giorni.`);
    return { success: true, count: result.count, days };
  } catch (error) {
    console.error('[AutoArchive] Errore esecuzione archiviazione automatica:', error);
    throw error;
  }
}
