from django.db import migrations, models
import django.db.models.deletion


def seed_initial_categories(apps, schema_editor):
    InventoryCategory = apps.get_model('inventory', 'InventoryCategory')
    InventorySubcategory = apps.get_model('inventory', 'InventorySubcategory')
    Product = apps.get_model('inventory', 'Product')

    base_categories = [
        ('ACCESORIO', 'Accesorio', True, ['Cargador', 'Cable', 'Vidrio Templado', 'Funda / Case', 'Audífonos']),
        ('REPUESTO', 'Repuesto', True, ['Pantalla', 'Batería', 'Pin de Carga', 'Flex / Conector']),
        ('SERVICIO', 'Servicio Técnico', True, []),
        ('HERRAMIENTA', 'Herramienta', True, []),
        ('OTRO', 'Otro', True, []),
    ]

    code_to_cat = {}
    for code, name, is_sys, subs in base_categories:
        cat, _ = InventoryCategory.objects.get_or_create(
            code=code,
            defaults={'name': name, 'is_system': is_sys},
        )
        code_to_cat[code] = cat
        for sub_name in subs:
            InventorySubcategory.objects.get_or_create(category=cat, name=sub_name)

    # Vincular productos existentes (si hubiera en local) a su category_ref
    for prod in Product.objects.all():
        code = (prod.category or 'ACCESORIO').upper()
        cat = code_to_cat.get(code)
        if cat and not prod.category_ref_id:
            prod.category_ref = cat
            prod.save(update_fields=['category_ref'])


class Migration(migrations.Migration):

    dependencies = [
        ('inventory', '0001_initial'),
    ]

    operations = [
        migrations.CreateModel(
            name='InventoryCategory',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('code', models.CharField(max_length=40, unique=True, verbose_name='Código Interno')),
                ('name', models.CharField(max_length=80, unique=True, verbose_name='Nombre de Categoría')),
                ('is_system', models.BooleanField(default=False, verbose_name='¿Es categoría base del sistema?')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
            ],
            options={
                'verbose_name': 'Categoría de Inventario',
                'verbose_name_plural': 'Categorías de Inventario',
                'ordering': ['name'],
            },
        ),
        migrations.CreateModel(
            name='InventorySubcategory',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(max_length=80, verbose_name='Nombre de Subcategoría')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('category', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='subcategories', to='inventory.inventorycategory', verbose_name='Categoría Padre')),
            ],
            options={
                'verbose_name': 'Subcategoría de Inventario',
                'verbose_name_plural': 'Subcategorías de Inventario',
                'ordering': ['name'],
                'unique_together': {('category', 'name')},
            },
        ),
        migrations.AlterField(
            model_name='product',
            name='category',
            field=models.CharField(default='ACCESORIO', max_length=40, verbose_name='Categoría (Código)'),
        ),
        migrations.AddField(
            model_name='product',
            name='category_ref',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='products', to='inventory.inventorycategory', verbose_name='Categoría'),
        ),
        migrations.AddField(
            model_name='product',
            name='subcategory_ref',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='products', to='inventory.inventorysubcategory', verbose_name='Subcategoría'),
        ),
        migrations.RunPython(seed_initial_categories, migrations.RunPython.noop),
    ]
